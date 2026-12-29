import { TipoOperacionPppoe } from 'src/modules/pppoe-operacion/public/pppoe-operacion.types';
import { Inject, Injectable } from '@nestjs/common';

import { OrigenOperacionPppoe } from 'src/modules/pppoe-auditoria/public/pppoe-auditoria.types';

import {
  PppoeProvisionamientoPort,
  ActivarSecretPppoeInput,
  CrearSecretPppoeInput,
  DarDeBajaServicioPppoeInput,
  EjecutarOperacionPppoeResult,
  EliminarSecretPppoeInput,
  ReactivarServicioPppoeInput,
  ReintentarOperacionPppoeInput,
  SuspenderServicioPppoeInput,
} from '../../public/pppoe-provisionamiento.port';

import { CrearYEjecutarOperacionPppoeUseCase } from '../use-cases/crear-y-ejecutar-operacion-pppoe.use-case';

import {
  CrearYEjecutarActivacionPppoeUseCase,
  ModoActivacionPppoe,
} from '../use-cases/crear-y-ejecutar-activacion-pppoe.use-case';

import { CrearYEjecutarSuspensionPppoeUseCase } from '../use-cases/crear-y-ejecutar-suspension-pppoe.use-case';

import { EjecutarPppoeOperacionUseCase } from '../use-cases/ejecutar-pppoe-operacion.use-case';
import {
  PPPOE_CLIENTE_CUENTA,
  PppoeClienteCuentaFacadePort,
} from 'src/modules/pppoe-cliente-cuenta/public/pppoe-cliente-cuenta.facade.port';
import {
  PPPOE_OPERACION_AUDITORIA,
  PppoeOperacionAuditoriaPort,
} from '../ports/pppoe-operacion-auditoria.port';
import { CrearYEjecutarEliminacionPppoeUseCase } from '../use-cases/crear-y-ejecutar-eliminacion-pppoe.use-case';

import { MIKROTIK_ROUTER_CONNECTION_CONTEXT } from 'src/mikro-tik/infra/tokens/mikrotik-router.tokens';

import { MikrotikRouterConnectionContextPort } from 'src/mikro-tik/domain/ports/mikrotik-router-connection-context.port';
import {
  PPPOE_OPERACION,
  PppoeOperacionFacadePort,
} from 'src/modules/pppoe-operacion/public/pppoe-operacion.facade.port';
import { PppoeOperacionReadModel } from 'src/modules/pppoe-operacion/public/pppoe-operacion.types';
import {
  ProvisionamientoPppoeDatosInvalidosError,
  ProvisionamientoPppoeEstadoInvalidoError,
} from '../../domain/errors/pppoe-automatizacion.errors';
import { OperacionPppoeNoEncontradaError } from 'src/modules/pppoe-operacion/public/pppoe-operacion.types';

/**
 * Implementación de la fachada pública
 * de provisionamiento PPPoE.
 *
 * Los módulos consumidores no conocen:
 *
 * - sesiones SSH;
 * - comandos RouterOS;
 * - pasos técnicos;
 * - credenciales cifradas;
 * - repositorios internos.
 */
@Injectable()
export class PppoeProvisionamientoService implements PppoeProvisionamientoPort {
  constructor(
    @Inject(PPPOE_OPERACION)
    private readonly operaciones: PppoeOperacionFacadePort,
    private readonly crearSecretUseCase: CrearYEjecutarOperacionPppoeUseCase,
    private readonly activarSecretUseCase: CrearYEjecutarActivacionPppoeUseCase,
    private readonly suspenderServicioUseCase: CrearYEjecutarSuspensionPppoeUseCase,
    private readonly eliminarSecretUseCase: CrearYEjecutarEliminacionPppoeUseCase,
    private readonly ejecutarOperacionUseCase: EjecutarPppoeOperacionUseCase,
    @Inject(MIKROTIK_ROUTER_CONNECTION_CONTEXT)
    private readonly routerContext: MikrotikRouterConnectionContextPort,
    @Inject(PPPOE_OPERACION_AUDITORIA)
    private readonly operacionAuditoria: PppoeOperacionAuditoriaPort,
    @Inject(PPPOE_CLIENTE_CUENTA)
    private readonly cuentasPppoe: PppoeClienteCuentaFacadePort,
  ) {}

  /**
   * Crea o confirma el secret en estado deshabilitado.
   */
  crearSecret(
    input: CrearSecretPppoeInput,
  ): Promise<EjecutarOperacionPppoeResult> {
    return this.crearSecretUseCase.execute(input);
  }

  /**
   * Activa el secret durante el flujo de instalación.
   *
   * La reactivación de una cuenta suspendida utilizará
   * una operación pública separada.
   */
  activarSecret(
    input: ActivarSecretPppoeInput,
  ): Promise<EjecutarOperacionPppoeResult> {
    const instalacionId = input.instalacionId;

    if (
      typeof instalacionId !== 'number' ||
      !Number.isInteger(instalacionId) ||
      instalacionId <= 0
    ) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'instalacionId es obligatorio para activar el servicio desde una instalación.',
      );
    }

    return this.activarSecretUseCase.execute({
      modo: ModoActivacionPppoe.INSTALACION,
      empresaId: input.empresaId,
      cuentaPppoeId: input.cuentaPppoeId,
      instalacionId,
      claveIdempotencia: input.claveIdempotencia,
      actor: {
        origen: input.actor.origen,
        iniciadoPorId: input.actor.iniciadoPorId,
        operadorNombre: input.actor.operadorNombre ?? null,
        ipOrigen: input.actor.ipOrigen ?? null,
        userAgent: input.actor.userAgent ?? null,
      },
      motivo: input.motivo ?? null,
    });
  }

  /**
   * Reactiva manualmente una cuenta PPPoE suspendida.
   *
   * No pertenece a una instalación y exige un
   * motivo administrativo explícito.
   */
  reactivarServicio(
    input: ReactivarServicioPppoeInput,
  ): Promise<EjecutarOperacionPppoeResult> {
    return this.activarSecretUseCase.execute({
      modo: ModoActivacionPppoe.REACTIVACION_MANUAL,
      empresaId: input.empresaId,
      cuentaPppoeId: input.cuentaPppoeId,
      claveIdempotencia: input.claveIdempotencia,
      motivo: input.motivo,
      actor: {
        origen: input.actor.origen,
        iniciadoPorId: input.actor.iniciadoPorId,
        ipOrigen: input.actor.ipOrigen ?? null,
        userAgent: input.actor.userAgent ?? null,
      },
    });
  }

  /**
   * Deshabilita el secret y remueve sesiones activas.
   */
  suspenderServicio(
    input: SuspenderServicioPppoeInput,
  ): Promise<EjecutarOperacionPppoeResult> {
    return this.suspenderServicioUseCase.execute(input);
  }

  /**
   * Elimina definitivamente el secret durante
   * una desinstalación autorizada.
   */
  eliminarSecret(
    input: EliminarSecretPppoeInput,
  ): Promise<EjecutarOperacionPppoeResult> {
    return this.eliminarSecretUseCase.execute(input);
  }

  /**
   * Elimina definitivamente una cuenta PPPoE
   * mediante una baja administrativa manual.
   *
   * No pertenece a:
   *
   * - ClienteInstalacion;
   * - ClienteDesinstalacion.
   *
   * La reautenticación del operador debe realizarse
   * antes de llegar a esta fachada.
   *
   * La operación técnica reutilizada continúa siendo
   * ELIMINAR_SECRET.
   */
  darDeBajaServicio(
    input: DarDeBajaServicioPppoeInput,
  ): Promise<EjecutarOperacionPppoeResult> {
    return this.eliminarSecretUseCase.executeBajaManual(input);
  }

  /**
   * Crea un intento nuevo a partir del último intento
   * FALLIDO o PARCIAL y lo ejecuta.
   *
   * Nunca reutiliza la operación anterior.
   */
  async reintentarOperacion(
    input: ReintentarOperacionPppoeInput,
  ): Promise<EjecutarOperacionPppoeResult> {
    this.validateRetryInput(input);

    const routerSnapshot = await this.resolveCurrentRetryRouterSnapshot({
      empresaId: input.empresaId,
      operacionId: input.operacionId,
    });

    const aggregate = await this.operaciones.crearReintento({
      operacionId: input.operacionId,
      claveIdempotencia: input.claveIdempotencia,
      iniciadoPorId: input.actor.iniciadoPorId,
      origen: input.actor.origen,
      motivo: input.motivo,
      /*
       * El reintento captura nuevamente el destino actual.
       *
       * No copia el snapshot histórico del intento anterior.
       */
      mikrotikRouterId: routerSnapshot.mikrotikRouterId,
      routerHostSnapshot: routerSnapshot.routerHostSnapshot,
      routerPuertoSnapshot: routerSnapshot.routerPuertoSnapshot,
    });

    const operacion = aggregate.operacion;

    const operacionId = this.requireOperationId(operacion);

    if (aggregate.creada) {
      if (aggregate.operacionAnteriorId === null) {
        throw new ProvisionamientoPppoeEstadoInvalidoError(
          'El nuevo reintento no contiene la referencia a la operación anterior.',
        );
      }

      await this.operacionAuditoria.registrarReintentada({
        operacion,
        operacionAnteriorId: aggregate.operacionAnteriorId,
        actor: {
          operadorId: input.actor.iniciadoPorId,
          operadorNombre: input.actor.operadorNombre ?? null,
          ipOrigen: input.actor.ipOrigen ?? null,
          userAgent: input.actor.userAgent ?? null,
        },
      });
    }

    /**
     * La misma clave puede repetirse después de que
     * el reintento ya terminó.
     */
    if (operacion.esTerminal) {
      return this.buildExistingResult(operacion);
    }

    /**
     * Otra solicitud ya reclamó este mismo reintento.
     *
     * No repetimos comandos SSH.
     */
    if (operacion.estaEjecutando) {
      return this.buildExistingResult(operacion);
    }

    /**
     * Una operación protegida recién creada permanecerá
     * PENDIENTE hasta que otro flujo la autorice.
     */
    if (operacion.estaPendiente && operacion.requiereReautenticacion) {
      throw new ProvisionamientoPppoeEstadoInvalidoError(
        'El reintento PPPoE requiere autorización antes de ejecutarse.',
      );
    }

    /**
     * Una operación ya AUTORIZADA puede comenzar.
     */
    if (!operacion.estaPendiente && !operacion.estaAutorizada) {
      throw new ProvisionamientoPppoeEstadoInvalidoError(
        `El reintento PPPoE no puede ejecutarse desde el estado ${operacion.estado}.`,
      );
    }

    return this.ejecutarOperacionUseCase.execute({
      empresaId: input.empresaId,
      operacionId,
    });
  }

  private async resolveCurrentRetryRouterSnapshot(params: {
    empresaId: number;

    operacionId: number;
  }): Promise<{
    mikrotikRouterId: number;

    routerHostSnapshot: string;

    routerPuertoSnapshot: number;
  }> {
    /*
     * El endpoint permite enviar la operación raíz
     * o cualquier intento perteneciente a la cadena.
     */
    const operacionSolicitada = await this.operaciones.buscar({
      por: 'ID',
      operacionId: params.operacionId,
    });

    if (!operacionSolicitada) {
      throw new OperacionPppoeNoEncontradaError();
    }

    // Reintentar uno antiguo podría pisar un plan puesto después.
    if (operacionSolicitada.tipo === TipoOperacionPppoe.CAMBIAR_PERFIL) {
      throw new ProvisionamientoPppoeEstadoInvalidoError(
        'Un cambio de plan no se reintenta: vuelve a cambiar el plan desde el cliente.',
      );
    }

    const operacionRaizId =
      operacionSolicitada.reintentoDeId ??
      this.requireOperationId(operacionSolicitada);

    /*
     * El snapshot se construye para el contexto del último
     * intento de la cadena, no necesariamente para el ID
     * enviado por el controlador.
     */
    const ultimoIntento = await this.operaciones.buscar({
      por: 'ULTIMO_INTENTO',
      operacionRaizId,
    });

    if (!ultimoIntento) {
      throw new OperacionPppoeNoEncontradaError();
    }

    const router = await this.routerContext.resolve(
      ultimoIntento.mikrotikRouterId,
    );

    const host = router.host?.trim();

    if (!host) {
      throw new ProvisionamientoPppoeEstadoInvalidoError(
        'El router MikroTik no contiene un host válido.',
      );
    }

    if (
      !Number.isInteger(router.port) ||
      router.port < 1 ||
      router.port > 65_535
    ) {
      throw new ProvisionamientoPppoeEstadoInvalidoError(
        'El router MikroTik no contiene un puerto SSH válido.',
      );
    }

    return {
      mikrotikRouterId: ultimoIntento.mikrotikRouterId,
      routerHostSnapshot: host,
      routerPuertoSnapshot: router.port,
    };
  }

  /**
   * Devuelve el resultado persistido de una operación
   * que no debe volver a ejecutarse.
   */
  private async buildExistingResult(
    operacion: PppoeOperacionReadModel,
  ): Promise<EjecutarOperacionPppoeResult> {
    const primitives = operacion;

    const estadoCuenta = await this.findAccountStateSafely({
      empresaId: operacion.empresaId,
      cuentaPppoeId: operacion.cuentaPppoeId,
    });

    return {
      operacionId: this.requireOperationId(operacion),
      cuentaPppoeId: operacion.cuentaPppoeId,
      tipo: operacion.tipo,
      estadoOperacion: operacion.estado,
      estadoCuenta,
      numeroIntento: operacion.numeroIntento,
      reintentable: operacion.puedeReintentarse,
      resultado: primitives.resultado,
      errorCodigo: primitives.errorCodigo,
      errorMensaje: primitives.errorMensaje,
    };
  }

  /**
   * Obtiene el estado local sin sustituir el resultado
   * principal cuando la cuenta no puede consultarse.
   */
  private async findAccountStateSafely(params: {
    empresaId: number;

    cuentaPppoeId: number;
  }): Promise<EjecutarOperacionPppoeResult['estadoCuenta']> {
    try {
      const cuenta = await this.cuentasPppoe.buscarPorId(params.cuentaPppoeId);

      if (!cuenta || cuenta.empresaId !== params.empresaId) {
        return null;
      }

      return cuenta.estado;
    } catch {
      return null;
    }
  }

  private requireOperationId(operacion: PppoeOperacionReadModel): number {
    if (operacion.id === null) {
      throw new ProvisionamientoPppoeEstadoInvalidoError(
        'La operación PPPoE no contiene un identificador persistido.',
      );
    }

    return operacion.id;
  }

  private validateRetryInput(input: ReintentarOperacionPppoeInput): void {
    this.assertPositiveInteger(input.empresaId, 'empresaId');
    this.assertPositiveInteger(input.operacionId, 'operacionId');
    this.assertRequiredString(input.claveIdempotencia, 'claveIdempotencia');

    if (!input.actor) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'actor es obligatorio.',
      );
    }

    if (input.actor.iniciadoPorId !== null) {
      this.assertPositiveInteger(
        input.actor.iniciadoPorId,
        'actor.iniciadoPorId',
      );
    }

    if (
      input.actor.origen === OrigenOperacionPppoe.OPERADOR &&
      input.actor.iniciadoPorId === null
    ) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'actor.iniciadoPorId es obligatorio cuando el origen es OPERADOR.',
      );
    }
  }

  private assertPositiveInteger(value: number, field: string): void {
    if (!Number.isInteger(value) || value <= 0) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        `${field} debe ser un entero positivo.`,
      );
    }
  }

  private assertRequiredString(value: string, field: string): void {
    if (typeof value !== 'string' || !value.trim()) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        `${field} es obligatorio.`,
      );
    }
  }
}
