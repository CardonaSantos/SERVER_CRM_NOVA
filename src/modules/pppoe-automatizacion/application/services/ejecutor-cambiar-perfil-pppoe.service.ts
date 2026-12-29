import { Inject, Injectable, Logger } from '@nestjs/common';

import { MikrotikSshSessionPort } from 'src/modules/mikrotik-ssh/public/mikrotik-ssh-session.port';
import {
  MIKROTIK_SSH_PORT,
  MikrotikSshPort,
} from 'src/modules/mikrotik-ssh/public/mikrotik-ssh.port';
import {
  CodigoErrorMikrotikSsh,
  EfectoRemotoMikrotik,
  FaseFalloMikrotikSsh,
  MetodoAutenticacionMikrotikSsh,
} from 'src/modules/mikrotik-ssh/public/mikrotik-ssh.types';
import {
  PppoeOperacionPasoReadModel,
  PppoeOperacionResultado,
  TipoOperacionPppoe,
  TipoPasoPppoe,
} from 'src/modules/pppoe-operacion/public/pppoe-operacion.types';

import {
  PppoeOperacionStepError,
  ProvisionamientoPppoeEstadoInvalidoError,
} from '../../domain/errors/pppoe-automatizacion.errors';
import { ESPERA, EsperaPort } from '../ports/espera.port';
import { PppoeOperacionStepRunnerService } from './pppoe-operacion-step-runner.service';
import { ContextoEjecucionPppoe } from './resolver-contexto-ejecucion-pppoe.service';

/** Margen para que el equipo del cliente vuelva a marcar: unos 60 segundos. */
const INTENTOS_RECONEXION = 20;
const PAUSA_RECONEXION_MS = 3000;

/**
 * Qué se comprobó de la conexión del cliente después del cambio:
 * - CONFIRMADA: volvió a conectar.
 * - SIN_SESION: no estaba conectado; aplicará cuando conecte.
 * - PENDIENTE: no se pudo cerrar su sesión; sigue con la velocidad anterior.
 * - NO_CONFIRMADA: ya tenía este perfil y no se le vio volver.
 */
export type ReconexionPppoe =
  | 'CONFIRMADA'
  | 'SIN_SESION'
  | 'PENDIENTE'
  | 'NO_CONFIRMADA';

export type EjecutarCambiarPerfilPppoeParams = {
  contexto: ContextoEjecucionPppoe;
  pasos: PppoeOperacionPasoReadModel[];
};

type Sesion = { actual: MikrotikSshSessionPort };

/**
 * Cambia el perfil de un secret sin deshabilitarlo ni borrarlo. Si el cliente
 * estaba conectado y no vuelve, restaura el perfil que tenía el router.
 */
@Injectable()
export class EjecutorCambiarPerfilPppoeService {
  private readonly logger = new Logger(EjecutorCambiarPerfilPppoeService.name);

  constructor(
    @Inject(MIKROTIK_SSH_PORT)
    private readonly mikrotikSsh: MikrotikSshPort,
    private readonly stepRunner: PppoeOperacionStepRunnerService,
    @Inject(ESPERA)
    private readonly espera: EsperaPort,
  ) {}

  async execute(
    params: EjecutarCambiarPerfilPppoeParams,
  ): Promise<PppoeOperacionResultado> {
    const { contexto, pasos } = params;
    const { operacion, cuenta, perfil } = contexto;

    if (operacion.tipo !== TipoOperacionPppoe.CAMBIAR_PERFIL) {
      throw new ProvisionamientoPppoeEstadoInvalidoError(
        `No puede cambiarse el perfil con una operación de tipo ${operacion.tipo}.`,
      );
    }

    const usuario = cuenta.usuario;
    const nuevo = perfil.codigoPerfil;
    const paso = (tipo: TipoPasoPppoe) => {
      const encontrado = pasos.find((p) => p.tipo === tipo);
      if (!encontrado) {
        throw new ProvisionamientoPppoeEstadoInvalidoError(
          `La operación no contiene el paso ${tipo}.`,
        );
      }
      return {
        empresaId: operacion.empresaId,
        operacionId: operacion.id,
        orden: encontrado.orden,
      };
    };

    let sesion: Sesion | null = null;

    try {
      await this.stepRunner.ejecutar({
        ...paso(TipoPasoPppoe.CONECTAR_ROUTER),
        comandoSanitizado: 'CONECTAR_ROUTER',
        ejecutar: async () => {
          sesion = { actual: await this.conectar(contexto) };
          return {
            value: true,
            respuestaSanitizada: 'Sesión SSH abierta.',
          };
        },
      });
      const conexion = sesion as unknown as Sesion;

      // Todo lo que puede impedir el cambio se comprueba antes de tocar nada.
      const { anterior, sesionesPrevias } = await this.stepRunner.ejecutar({
        ...paso(TipoPasoPppoe.BUSCAR_SECRET),
        comandoSanitizado: `BUSCAR_SECRET y PERFIL ${nuevo}`,
        ejecutar: async () => {
          const busqueda = await conexion.actual.buscarSecret({
            usuarioPppoe: usuario,
          });
          const perfilActual = busqueda.secret?.codigoPerfil;

          if (!busqueda.encontrado || !perfilActual) {
            throw this.sinCambios(
              CodigoErrorMikrotikSsh.SECRET_NO_ENCONTRADO,
              'El usuario PPPoE no existe en el router o no tiene perfil.',
            );
          }
          if (!(await conexion.actual.existePerfil(nuevo))) {
            throw this.sinCambios(
              'PPPOE_PERFIL_NO_EXISTE_EN_ROUTER',
              `El router no tiene el perfil ${nuevo}. No se cambió nada.`,
            );
          }

          const previas = await conexion.actual.listarSesionesActivas(usuario);

          return {
            value: { anterior: perfilActual, sesionesPrevias: previas },
            respuestaSanitizada: `Perfil actual ${perfilActual}; sesiones activas: ${previas.length}.`,
          };
        },
      });

      const cambia = anterior !== nuevo;

      if (cambia) {
        await this.stepRunner.ejecutar({
          ...paso(TipoPasoPppoe.ACTUALIZAR_PERFIL),
          comandoSanitizado: `ACTUALIZAR_PERFIL ${anterior} -> ${nuevo}`,
          ejecutar: async () => {
            try {
              await conexion.actual.cambiarPerfilSecret(usuario, nuevo);
              await this.confirmarPerfil(conexion, usuario, nuevo);
            } catch (error: unknown) {
              // La sesión sigue abierta: basta con devolver el perfil.
              throw await this.restaurar({
                contexto,
                conexion,
                anterior,
                cerrarSesion: false,
                causa: error,
              });
            }
            return {
              value: true,
              respuestaSanitizada: `El secret usa el perfil ${nuevo}.`,
            };
          },
        });
      } else {
        await this.stepRunner.omitir({
          ...paso(TipoPasoPppoe.ACTUALIZAR_PERFIL),
          motivo: 'El router ya tenía el perfil.',
        });
      }

      let cerrada = false;

      if (sesionesPrevias.length > 0) {
        cerrada = await this.stepRunner.ejecutar({
          ...paso(TipoPasoPppoe.REMOVER_SESION_ACTIVA),
          comandoSanitizado: 'CERRAR_SESION_ACTIVA',
          ejecutar: async () => {
            try {
              await conexion.actual.cerrarSesionesActivas(usuario);
              return { value: true, respuestaSanitizada: 'Sesión cerrada.' };
            } catch {
              return {
                value: false,
                respuestaSanitizada:
                  'No se pudo cerrar la sesión; la velocidad se aplicará al reconectar.',
              };
            }
          },
        });
      } else {
        await this.stepRunner.omitir({
          ...paso(TipoPasoPppoe.REMOVER_SESION_ACTIVA),
          motivo: 'El cliente no estaba conectado.',
        });
      }

      const reconexion = await this.stepRunner.ejecutar({
        ...paso(TipoPasoPppoe.CONFIRMAR_SECRET),
        comandoSanitizado: `CONFIRMAR_PERFIL ${nuevo} y RECONEXION`,
        ejecutar: async () => {
          let estado: ReconexionPppoe =
            sesionesPrevias.length > 0 ? 'PENDIENTE' : 'SIN_SESION';
          try {
            if (cerrada) {
              const volvio = await this.esperarSesionNueva(
                conexion,
                usuario,
                sesionesPrevias,
              );
              if (!volvio && cambia) {
                throw this.sinCambios(
                  'PPPOE_SIN_RECONEXION',
                  'El cliente no volvió a conectar con el plan nuevo.',
                );
              }
              estado = volvio ? 'CONFIRMADA' : 'NO_CONFIRMADA';
            }
            await this.confirmarPerfil(conexion, usuario, nuevo);
          } catch (error: unknown) {
            if (!cambia) throw error;
            throw await this.restaurar({
              contexto,
              conexion,
              anterior,
              cerrarSesion: cerrada,
              causa: error,
            });
          }
          return {
            value: estado,
            respuestaSanitizada: `Perfil ${nuevo} confirmado; reconexión ${estado}.`,
          };
        },
      });

      return { perfilAnterior: anterior, perfilNuevo: nuevo, reconexion };
    } finally {
      await this.cerrar(sesion);
    }
  }

  private async conectar(
    contexto: ContextoEjecucionPppoe,
  ): Promise<MikrotikSshSessionPort> {
    return this.mikrotikSsh.abrirSesion({
      host: contexto.router.host,
      port: contexto.router.port,
      username: contexto.router.username,
      autenticacion: {
        metodo: MetodoAutenticacionMikrotikSsh.PASSWORD,
        password: contexto.router.password,
      },
      verificacionHost: { verificar: false },
    });
  }

  private async confirmarPerfil(
    conexion: Sesion,
    usuarioPppoe: string,
    codigoPerfil: string,
  ): Promise<void> {
    await conexion.actual.confirmarSecret({
      debeExistir: true,
      usuarioPppoe,
      codigoPerfilEsperado: codigoPerfil,
    });
  }

  private async esperarSesionNueva(
    conexion: Sesion,
    usuario: string,
    previas: string[],
  ): Promise<boolean> {
    for (let intento = 0; intento < INTENTOS_RECONEXION; intento += 1) {
      await this.espera.esperar(PAUSA_RECONEXION_MS);
      try {
        const actuales = await conexion.actual.listarSesionesActivas(usuario);
        if (actuales.some((id) => !previas.includes(id))) return true;
      } catch {
        // Un fallo de lectura no decide: se vuelve a mirar.
      }
    }
    return false;
  }

  /**
   * Devuelve el secret a su perfil anterior y arma el error del paso. Si la
   * conexión se perdió, abre otra para intentarlo.
   */
  private async restaurar(params: {
    contexto: ContextoEjecucionPppoe;
    conexion: Sesion;
    anterior: string;
    cerrarSesion: boolean;
    causa: unknown;
  }): Promise<PppoeOperacionStepError> {
    const { contexto, conexion, anterior } = params;
    const usuario = contexto.cuenta.usuario;
    const causa = PppoeOperacionStepError.from(params.causa);
    const devolver = async () => {
      await conexion.actual.cambiarPerfilSecret(usuario, anterior);
      await this.confirmarPerfil(conexion, usuario, anterior);
    };

    try {
      try {
        await devolver();
      } catch {
        await this.cerrar(conexion);
        conexion.actual = await this.conectar(contexto);
        await devolver();
      }
    } catch {
      this.logger.error(
        `No se pudo restaurar el perfil. operacionId=${contexto.operacion.id}`,
      );
      return new PppoeOperacionStepError({
        errorCodigo: 'PPPOE_CAMBIO_SIN_RESTAURAR',
        errorMensaje: `${causa.message} No se pudo restaurar el perfil anterior: vuelve a ejecutar el cambio de plan cuando el router responda.`,
        efectoRemoto: EfectoRemotoMikrotik.POSIBLE,
        reintentable: false,
        fase: causa.fase,
      });
    }

    if (params.cerrarSesion) {
      // Para que no se quede conectado con el plan que se descartó.
      await conexion.actual
        .cerrarSesionesActivas(usuario)
        .catch(() => undefined);
    }

    return new PppoeOperacionStepError({
      errorCodigo: causa.errorCodigo,
      errorMensaje: `${causa.message} Se restauró el perfil anterior.`,
      // El router quedó como estaba: la operación termina FALLIDA, no PARCIAL.
      efectoRemoto: EfectoRemotoMikrotik.NO_INICIADO,
      reintentable: false,
      fase: causa.fase,
    });
  }

  private sinCambios(
    errorCodigo: string,
    errorMensaje: string,
  ): PppoeOperacionStepError {
    return new PppoeOperacionStepError({
      errorCodigo,
      errorMensaje,
      efectoRemoto: EfectoRemotoMikrotik.NO_INICIADO,
      reintentable: false,
      fase: FaseFalloMikrotikSsh.CONFIRMACION,
    });
  }

  private async cerrar(sesion: Sesion | null): Promise<void> {
    try {
      await sesion?.actual.cerrar();
    } catch {
      // Cerrar la conexión no cambia el resultado de la operación.
    }
  }
}
