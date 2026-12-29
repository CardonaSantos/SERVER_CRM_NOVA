import { Inject, Injectable } from '@nestjs/common';

import { MIKROTIK_ROUTER_REPOSITORY } from 'src/mikro-tik/infra/tokens/mikrotik-router.tokens';
import { MikrotikRouterRepositoryPort } from 'src/mikro-tik/domain/ports/mikrotik-router-repository.port';
import {
  PPPOE_ACCESO_INTERNET,
  PppoeAccesoInternetFacadePort,
} from 'src/modules/pppoe-acceso-internet/public/pppoe-acceso-internet.facade.port';
import { OrigenOperacionPppoe } from 'src/modules/pppoe-auditoria/public/pppoe-auditoria.types';
import {
  PPPOE_CLIENTE_CUENTA,
  PppoeClienteCuentaFacadePort,
} from 'src/modules/pppoe-cliente-cuenta/public/pppoe-cliente-cuenta.facade.port';
import {
  CuentaPppoeNoEncontradaError,
  estadoAdmiteCambioDePlan,
} from 'src/modules/pppoe-cliente-cuenta/public/pppoe-cliente-cuenta.types';
import {
  PPPOE_OPERACION,
  PppoeOperacionFacadePort,
} from 'src/modules/pppoe-operacion/public/pppoe-operacion.facade.port';
import {
  OperacionPppoeIdempotenciaError,
  PppoeOperacionReadModel,
  TipoOperacionPppoe,
} from 'src/modules/pppoe-operacion/public/pppoe-operacion.types';
import {
  PPPOE_PERFIL_HOMOLOGACION,
  PppoePerfilHomologacionFacadePort,
} from 'src/modules/pppoe-perfil-homologacion/public/pppoe-perfil-homologacion.facade.port';
import { PerfilHomologacionNoEncontradoError } from 'src/modules/pppoe-perfil-homologacion/public/pppoe-perfil-homologacion.types';
import {
  SERVICIO,
  ServicioFacadePort,
} from 'src/modules/servicio/public/servicio.facade.port';

import {
  ProvisionamientoPppoeEstadoInvalidoError,
  RouterMikrotikNoEncontradoError,
} from '../../domain/errors/pppoe-automatizacion.errors';
import {
  PPPOE_OPERACION_AUDITORIA,
  PppoeOperacionAuditoriaPort,
} from '../ports/pppoe-operacion-auditoria.port';
import { EjecutarOperacionPppoeResult } from '../../public/pppoe-provisionamiento.port';
import { EjecutarPppoeOperacionUseCase } from './ejecutar-pppoe-operacion.use-case';

export type CrearYEjecutarCambioPlanPppoeInput = {
  empresaId: number;
  cuentaPppoeId: number;
  servicioInternetId: number;
  claveIdempotencia: string;
  motivo: string;
  actor: {
    iniciadoPorId: number;
    operadorNombre?: string | null;
    ipOrigen?: string | null;
    userAgent?: string | null;
  };
};

/**
 * Cambia el plan de un cliente con PPPoE: el router primero y, solo si confirma,
 * el CRM. Pedir el plan que ya tiene vuelve a aplicar su perfil en el router.
 */
@Injectable()
export class CrearYEjecutarCambioPlanPppoeUseCase {
  constructor(
    @Inject(PPPOE_OPERACION)
    private readonly operaciones: PppoeOperacionFacadePort,
    private readonly ejecutarOperacion: EjecutarPppoeOperacionUseCase,
    @Inject(PPPOE_OPERACION_AUDITORIA)
    private readonly auditoria: PppoeOperacionAuditoriaPort,
    @Inject(PPPOE_CLIENTE_CUENTA)
    private readonly cuentas: PppoeClienteCuentaFacadePort,
    @Inject(PPPOE_ACCESO_INTERNET)
    private readonly accesos: PppoeAccesoInternetFacadePort,
    @Inject(PPPOE_PERFIL_HOMOLOGACION)
    private readonly perfiles: PppoePerfilHomologacionFacadePort,
    @Inject(SERVICIO)
    private readonly servicios: ServicioFacadePort,
    @Inject(MIKROTIK_ROUTER_REPOSITORY)
    private readonly routers: MikrotikRouterRepositoryPort,
  ) {}

  async execute(
    input: CrearYEjecutarCambioPlanPppoeInput,
  ): Promise<EjecutarOperacionPppoeResult> {
    const clave = input.claveIdempotencia.trim();
    const previa = await this.operaciones.buscar({
      por: 'CLAVE_IDEMPOTENCIA',
      claveIdempotencia: clave,
    });
    if (previa) return this.resolver(input, previa);

    const cuenta = await this.cuentas.buscarPorId(input.cuentaPppoeId);
    if (!cuenta) throw new CuentaPppoeNoEncontradaError();

    if (!estadoAdmiteCambioDePlan(cuenta.estado) || !cuenta.tieneSecretCreado) {
      throw new ProvisionamientoPppoeEstadoInvalidoError(
        'Solo se cambia el plan de una cuenta PPPoE creada en el router y sin errores pendientes.',
      );
    }

    const acceso = await this.accesos.buscarPorId(cuenta.accesoInternetId);
    if (!acceso) {
      throw new ProvisionamientoPppoeEstadoInvalidoError(
        'La cuenta PPPoE no tiene un acceso de internet asociado.',
      );
    }

    await this.servicios.verificarPlanAsignable({
      planId: input.servicioInternetId,
      clienteId: acceso.clienteId,
    });

    const actual = await this.perfiles.buscarPorId(cuenta.perfilHomologacionId);
    if (!actual) throw new PerfilHomologacionNoEncontradoError();

    const destino = await this.perfiles.buscarActivoPorRouterYServicio({
      mikrotikRouterId: actual.mikrotikRouterId,
      servicioInternetId: input.servicioInternetId,
    });
    if (!destino?.id) {
      throw new ProvisionamientoPppoeEstadoInvalidoError(
        'El router del cliente no tiene un perfil homologado para ese plan.',
      );
    }

    const router = await this.routers.findById(actual.mikrotikRouterId);
    if (!router?.id) throw new RouterMikrotikNoEncontradoError();

    const agregado = await this.operaciones.crear({
      empresaId: input.empresaId,
      cuentaPppoeId: cuenta.id,
      mikrotikRouterId: router.id,
      perfilHomologacionId: destino.id,
      instalacionId: null,
      desinstalacionId: null,
      claveIdempotencia: clave,
      tipo: TipoOperacionPppoe.CAMBIAR_PERFIL,
      origen: OrigenOperacionPppoe.OPERADOR,
      iniciadoPorId: input.actor.iniciadoPorId,
      requiereReautenticacion: false,
      motivo: input.motivo.trim(),
      usuarioPppoeSnapshot: cuenta.usuario,
      codigoPerfilSnapshot: destino.codigoPerfil,
      routerHostSnapshot: router.host,
      routerPuertoSnapshot: router.sshPort,
    });

    if (agregado.creada) {
      await this.auditoria.registrarCreada({
        operacion: agregado.operacion,
        actor: {
          operadorId: input.actor.iniciadoPorId,
          operadorNombre: input.actor.operadorNombre ?? null,
          ipOrigen: input.actor.ipOrigen ?? null,
          userAgent: input.actor.userAgent ?? null,
        },
      });
    }

    return this.resolver(input, agregado.operacion);
  }

  private async resolver(
    input: CrearYEjecutarCambioPlanPppoeInput,
    operacion: PppoeOperacionReadModel,
  ): Promise<EjecutarOperacionPppoeResult> {
    if (
      operacion.tipo !== TipoOperacionPppoe.CAMBIAR_PERFIL ||
      operacion.cuentaPppoeId !== input.cuentaPppoeId ||
      operacion.id === null
    ) {
      throw new OperacionPppoeIdempotenciaError(
        'La clave de idempotencia ya pertenece a una operación PPPoE diferente.',
      );
    }

    if (operacion.esTerminal || operacion.estaEjecutando) {
      const cuenta = await this.cuentas.buscarPorId(operacion.cuentaPppoeId);
      return {
        operacionId: operacion.id,
        cuentaPppoeId: operacion.cuentaPppoeId,
        tipo: operacion.tipo,
        estadoOperacion: operacion.estado,
        estadoCuenta: cuenta?.estado ?? null,
        numeroIntento: operacion.numeroIntento,
        reintentable: false,
        resultado: operacion.resultado,
        errorCodigo: operacion.errorCodigo,
        errorMensaje: operacion.errorMensaje,
      };
    }

    return this.ejecutarOperacion.execute({
      empresaId: input.empresaId,
      operacionId: operacion.id,
    });
  }
}
