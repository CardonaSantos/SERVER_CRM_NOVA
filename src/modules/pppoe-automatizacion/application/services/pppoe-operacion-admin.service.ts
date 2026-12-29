import { CrearYEjecutarCambioPlanPppoeUseCase } from '../use-cases/crear-y-ejecutar-cambio-plan-pppoe.use-case';
import { TipoOperacionPppoe } from 'src/modules/pppoe-operacion/public/pppoe-operacion.types';
import { Inject, Injectable } from '@nestjs/common';
import { ContextoEliminacionPppoe } from '../../domain/enums/contexto-eliminacion-pppoe.enum';
import { resolverContextoEliminacion } from '../../domain/policies/contexto-eliminacion-pppoe.policy';
import { OrigenOperacionPppoe } from 'src/modules/pppoe-auditoria/public/pppoe-auditoria.types';
import {
  PPPOE_PROVISIONAMIENTO,
  PppoeProvisionamientoPort,
  EjecutarOperacionPppoeResult,
} from '../../public/pppoe-provisionamiento.port';
import { EjecutarPppoeOperacionUseCase } from '../use-cases/ejecutar-pppoe-operacion.use-case';
import { RecuperarPppoeOperacionInterrumpidaUseCase } from '../use-cases/recuperar-pppoe-operacion-interrumpida.use-case';
import { AuthService } from 'src/auth/auth.service';
import {
  PPPOE_OPERACION,
  PppoeOperacionFacadePort,
  ListarPppoeOperacionesInput,
  ContadoresPppoeOperaciones,
} from 'src/modules/pppoe-operacion/public/pppoe-operacion.facade.port';
import {
  EstadoOperacionPppoe,
  PppoeOperacionDetalle,
  PppoeOperacionListItem,
  PppoeOperacionReadModel,
} from 'src/modules/pppoe-operacion/public/pppoe-operacion.types';
import {
  AccionesOperacionPppoe,
  accionesDeOperacion,
} from '../../domain/policies/acciones-operacion-pppoe.policy';
import { ResultadoPaginado } from 'src/common/hexagonal/paginacion';

/** Operación del listado administrativo, con su contexto de eliminación. */
export type PppoeOperacionAdminItem = PppoeOperacionListItem & {
  contextoEliminacion: ContextoEliminacionPppoe | null;
};

/** Detalle administrativo de una operación, con su contexto de eliminación. */
export type PppoeOperacionAdminDetalle = PppoeOperacionDetalle & {
  contextoEliminacion: ContextoEliminacionPppoe | null;
  acciones: AccionesOperacionPppoe;
};
import {
  ProvisionamientoPppoeDatosInvalidosError,
  ProvisionamientoPppoeEstadoInvalidoError,
} from '../../domain/errors/pppoe-automatizacion.errors';

export type ActorAdministrativoPppoe = {
  operadorId: number;

  operadorNombre?: string | null;

  ipOrigen?: string | null;

  userAgent?: string | null;
};

export type AutorizarYEjecutarPppoeAdminParams = {
  empresaId: number;

  operacionId: number;

  password: string;

  actor: ActorAdministrativoPppoe;
};

export type CancelarPppoeAdminParams = {
  empresaId: number;

  operacionId: number;

  motivo: string;

  actor: ActorAdministrativoPppoe;
};

export type ReintentarPppoeAdminParams = {
  empresaId: number;

  operacionId: number;

  claveIdempotencia: string;

  motivo?: string | null;

  /**
   * Solo será obligatoria cuando el intento
   * corresponda a una baja manual definitiva.
   *
   * Nunca se envía al motor PPPoE.
   */
  contrasenaActual?: string | null;

  actor: ActorAdministrativoPppoe;
};

export type RecuperarPppoeAdminParams = {
  empresaId: number;

  operacionId: number;

  confirmarAbandono: true;

  fecha?: Date;

  actor: ActorAdministrativoPppoe;
};

export type CambiarPlanPppoeManualParams = SuspenderPppoeManualParams & {
  servicioInternetId: number;
};

export type SuspenderPppoeManualParams = {
  empresaId: number;

  cuentaPppoeId: number;

  claveIdempotencia: string;

  motivo: string;

  contrasenaActual: string;

  actor: ActorAdministrativoPppoe;
};

export type ReactivarPppoeManualParams = {
  empresaId: number;

  cuentaPppoeId: number;

  claveIdempotencia: string;

  contrasenaActual: string;

  motivo: string;

  actor: ActorAdministrativoPppoe;
};

type AccionManualCuentaPppoeBaseParams = {
  empresaId: number;

  cuentaPppoeId: number;

  motivo: string;
};

type AccionManualCuentaPppoeConIdempotenciaParams =
  AccionManualCuentaPppoeBaseParams & {
    claveIdempotencia: string;
  };

export type DarDeBajaPppoeManualParams = {
  empresaId: number;

  cuentaPppoeId: number;

  /**
   * La baja es definitiva, por lo que el motivo
   * administrativo es obligatorio.
   */
  motivo: string;

  /**
   * Se utiliza únicamente para reautenticar
   * al operador administrativo.
   *
   * Nunca debe enviarse al motor PPPoE.
   */
  contrasenaActual: string;

  actor: ActorAdministrativoPppoe;
};

/**
 *
 * Fachada de aplicación para las acciones administrativas
 * sobre operaciones PPPoE.
 *
 * El controlador no conoce repositorios, SSH ni entidades
 * internas de provisionamiento.
 */
@Injectable()
export class PppoeOperacionAdminService {
  constructor(
    @Inject(PPPOE_OPERACION)
    private readonly operaciones: PppoeOperacionFacadePort,
    private readonly ejecutarOperacionUseCase: EjecutarPppoeOperacionUseCase,
    private readonly recuperarOperacionUseCase: RecuperarPppoeOperacionInterrumpidaUseCase,
    private readonly authService: AuthService,
    @Inject(PPPOE_PROVISIONAMIENTO)
    private readonly provisionamiento: PppoeProvisionamientoPort,
    private readonly cambioDePlan: CrearYEjecutarCambioPlanPppoeUseCase,
  ) {}

  /**
   * Lista operaciones administrativas enriquecidas.
   *
   * contextoEliminacion es un dato derivado y no
   * requiere persistencia adicional.
   */
  async listar(
    input: ListarPppoeOperacionesInput,
  ): Promise<ResultadoPaginado<PppoeOperacionAdminItem>> {
    const { data, meta } = await this.operaciones.listar(input);

    return {
      items: data.map((operacion) => ({
        ...operacion,
        contextoEliminacion: resolverContextoEliminacion(operacion),
      })),
      total: meta.total,
      page: meta.page,
      limit: meta.limit,
    };
  }

  /** Cuántas operaciones hay en cada estado con los demás filtros. */
  contar(
    input: ListarPppoeOperacionesInput,
  ): Promise<ContadoresPppoeOperaciones> {
    return this.operaciones.contar(input);
  }

  /** Detalle con pasos y reintentos, el contexto de eliminación y las acciones. */
  async obtenerDetalle(params: {
    operacionId: number;
  }): Promise<PppoeOperacionAdminDetalle> {
    const operacion = await this.operaciones.obtenerDetalle({
      operacionId: params.operacionId,
    });

    const contextoEliminacion = resolverContextoEliminacion(operacion);

    return {
      ...operacion,
      contextoEliminacion,
      acciones: await this.resolverAcciones(operacion, contextoEliminacion),
    };
  }

  private async resolverAcciones(
    operacion: PppoeOperacionDetalle,
    contextoEliminacion: ContextoEliminacionPppoe | null,
  ): Promise<AccionesOperacionPppoe> {
    const [ultimoIntento, enCurso] = await Promise.all([
      this.operaciones.buscar({
        por: 'ULTIMO_INTENTO',
        operacionRaizId: operacion.reintentoDeId ?? operacion.id,
      }),
      this.operaciones.listar({
        cuentaPppoeId: operacion.cuentaPppoeId,
        estados: [
          EstadoOperacionPppoe.PENDIENTE,
          EstadoOperacionPppoe.AUTORIZADA,
          EstadoOperacionPppoe.EJECUTANDO,
        ],
        limit: 1,
      }),
    ]);

    return accionesDeOperacion({
      estado: operacion.estado,
      contextoEliminacion,
      esUltimoIntento: ultimoIntento?.id === operacion.id,
      cuentaOcupada: enCurso.meta.total > 0,
      esCambioDePlan: operacion.tipo === TipoOperacionPppoe.CAMBIAR_PERFIL,
    });
  }

  /**
   * Autoriza mediante contraseña y comienza
   * inmediatamente la operación protegida.
   *
   * Esto evita dejar una operación AUTORIZADA
   * sin un mecanismo posterior para ejecutarla.
   */
  async autorizarYEjecutar(
    params: AutorizarYEjecutarPppoeAdminParams,
  ): Promise<EjecutarOperacionPppoeResult> {
    this.validateActor(params.actor);

    const operacion = await this.operaciones.autorizar({
      operacionId: params.operacionId,
      operadorId: params.actor.operadorId,
      password: params.password,
    });

    const operacionId = this.requireOperationId(operacion);

    return this.ejecutarOperacionUseCase.execute({
      empresaId: params.empresaId,
      operacionId,
    });
  }

  /**
   * Cancela una operación que todavía no comenzó.
   */
  async cancelar(
    params: CancelarPppoeAdminParams,
  ): Promise<PppoeOperacionAdminDetalle> {
    this.validateActor(params.actor);

    const aggregate = await this.operaciones.cancelar({
      operacionId: params.operacionId,
      motivo: params.motivo,
    });

    return this.obtenerDetalle({
      operacionId: this.requireOperationId(aggregate.operacion),
    });
  }

  /**
   * Genera un intento nuevo y ejecuta el flujo técnico.
   */
  /**
   * Genera un intento nuevo y ejecuta el flujo técnico.
   *
   * Las operaciones administrativas destructivas de
   * BAJA MANUAL requieren una nueva reautenticación
   * antes de cada nuevo intento.
   *
   * Una baja manual se identifica por:
   *
   * - tipo = ELIMINAR_SECRET;
   * - instalacionId = null;
   * - desinstalacionId = null.
   *
   * Esto no afecta los reintentos del flujo formal
   * ClienteDesinstalacion.
   */
  /**
   * Genera un intento nuevo y ejecuta el flujo técnico.
   *
   * Una BAJA MANUAL exige una nueva reautenticación
   * antes de cada nuevo intento.
   */
  async reintentar(
    params: ReintentarPppoeAdminParams,
  ): Promise<EjecutarOperacionPppoeResult> {
    this.validateActor(params.actor);

    this.validateRetryRequest(params);

    /*
     * Puede recibirse la operación raíz o cualquier
     * intento perteneciente a la cadena.
     */
    const operacion = await this.operaciones.obtenerDetalle({
      operacionId: params.operacionId,
    });

    const contextoEliminacion = resolverContextoEliminacion(operacion);

    /*
     * No dejamos continuar datos históricos o futuros
     * que representen un ELIMINAR_SECRET con una
     * combinación estructural no reconocida.
     */
    if (contextoEliminacion === ContextoEliminacionPppoe.CONTEXTO_INVALIDO) {
      throw new ProvisionamientoPppoeEstadoInvalidoError(
        'La operación ELIMINAR_SECRET contiene un contexto funcional inválido y no puede reintentarse automáticamente.',
      );
    }

    /*
     * Una baja manual es una operación destructiva
     * independiente de ClienteDesinstalacion.
     *
     * Cada nuevo intento vuelve a confirmar la
     * identidad del operador.
     */
    if (contextoEliminacion === ContextoEliminacionPppoe.BAJA_MANUAL) {
      this.validateManualTerminationRetryPassword(params.contrasenaActual);

      await this.authService.reautenticarUsuarioPorId(
        params.actor.operadorId,
        params.contrasenaActual!,
      );
    }

    return this.provisionamiento.reintentarOperacion({
      empresaId: params.empresaId,
      operacionId: params.operacionId,
      claveIdempotencia: params.claveIdempotencia.trim(),
      actor: {
        origen: OrigenOperacionPppoe.OPERADOR,
        iniciadoPorId: params.actor.operadorId,
        operadorNombre: params.actor.operadorNombre ?? null,
        ipOrigen: params.actor.ipOrigen ?? null,
        userAgent: params.actor.userAgent ?? null,
      },
      motivo: params.motivo?.trim() || null,
    });
  }

  /**
   * Cierra una operación EJECUTANDO que fue confirmada
   * como abandonada.
   *
   * No vuelve a ejecutar SSH.
   */
  recuperar(
    params: RecuperarPppoeAdminParams,
  ): Promise<EjecutarOperacionPppoeResult> {
    this.validateActor(params.actor);

    return this.recuperarOperacionUseCase.execute({
      empresaId: params.empresaId,
      operacionId: params.operacionId,
      confirmarAbandono: params.confirmarAbandono,
      fecha: params.fecha,
    });
  }

  /**
   * Suspende manualmente una cuenta PPPoE.
   *
   * La acción no depende de instalación, cobranza
   * ni facturación.
   */
  /**
   * Suspende manualmente una cuenta PPPoE.
   *
   * La acción no depende de instalación, cobranza
   * ni facturación.
   */
  async suspenderManual(
    params: SuspenderPppoeManualParams,
  ): Promise<EjecutarOperacionPppoeResult> {
    this.validateActor(params.actor);

    this.validateManualAccountAction(params, 'suspensión');
    await this.authService.reautenticarUsuarioPorId(
      params.actor.operadorId,
      params.contrasenaActual,
    );

    return this.provisionamiento.suspenderServicio({
      empresaId: params.empresaId,
      cuentaPppoeId: params.cuentaPppoeId,
      claveIdempotencia: params.claveIdempotencia.trim(),
      motivo: params.motivo.trim(),
      actor: {
        origen: OrigenOperacionPppoe.OPERADOR,
        iniciadoPorId: params.actor.operadorId,
        operadorNombre: params.actor.operadorNombre ?? null,
        ipOrigen: params.actor.ipOrigen ?? null,
        userAgent: params.actor.userAgent ?? null,
      },
    });
  }

  /** Cambia el plan en el router y en el CRM. Pide contraseña. */
  async cambiarPlan(
    params: CambiarPlanPppoeManualParams,
  ): Promise<EjecutarOperacionPppoeResult> {
    this.validateActor(params.actor);
    this.validateManualAccountAction(params, 'cambio de plan');
    await this.authService.reautenticarUsuarioPorId(
      params.actor.operadorId,
      params.contrasenaActual,
    );

    return this.cambioDePlan.execute({
      empresaId: params.empresaId,
      cuentaPppoeId: params.cuentaPppoeId,
      servicioInternetId: params.servicioInternetId,
      claveIdempotencia: params.claveIdempotencia,
      motivo: params.motivo,
      actor: {
        iniciadoPorId: params.actor.operadorId,
        operadorNombre: params.actor.operadorNombre ?? null,
        ipOrigen: params.actor.ipOrigen ?? null,
        userAgent: params.actor.userAgent ?? null,
      },
    });
  }

  /**
   * Reactiva manualmente una cuenta PPPoE suspendida.
   *
   * No pertenece al flujo de instalación.
   */
  async reactivarManual(
    params: ReactivarPppoeManualParams,
  ): Promise<EjecutarOperacionPppoeResult> {
    this.validateActor(params.actor);

    this.validateManualAccountAction(params, 'reactivación');

    await this.authService.reautenticarUsuarioPorId(
      params.actor.operadorId,
      params.contrasenaActual,
    );

    return this.provisionamiento.reactivarServicio({
      empresaId: params.empresaId,
      cuentaPppoeId: params.cuentaPppoeId,
      claveIdempotencia: params.claveIdempotencia.trim(),
      motivo: params.motivo.trim(),
      actor: {
        origen: OrigenOperacionPppoe.OPERADOR,
        iniciadoPorId: params.actor.operadorId,
        ipOrigen: params.actor.ipOrigen ?? null,
        userAgent: params.actor.userAgent ?? null,
      },
    });
  }

  /**
   * Da de baja definitivamente una cuenta PPPoE
   * sin crear ClienteDesinstalacion.
   *
   * Diferencia respecto a suspenderManual():
   *
   * SUSPENSION
   *   - reversible;
   *   - conserva el secret;
   *   - permite reactivación.
   *
   * BAJA MANUAL
   *   - definitiva para este ciclo de acceso;
   *   - elimina el secret del MikroTik;
   *   - elimina sesiones activas;
   *   - termina con cuenta ELIMINADA;
   *   - termina con acceso BAJA.
   *
   * La contraseña se utiliza exclusivamente en esta
   * fachada administrativa para reautenticar al actor.
   *
   * Nunca se propaga al puerto ni al motor PPPoE.
   */
  async darDeBajaManual(
    params: DarDeBajaPppoeManualParams,
  ): Promise<EjecutarOperacionPppoeResult> {
    this.validateActor(params.actor);

    this.validateManualTermination(params);

    /*
     * Operación destructiva:
     *
     * confirmamos nuevamente la identidad del operador
     * antes de crear o ejecutar ELIMINAR_SECRET.
     */
    await this.authService.reautenticarUsuarioPorId(
      params.actor.operadorId,
      params.contrasenaActual,
    );

    /*
     * La idempotencia pertenece al backend.
     *
     * Existe una única intención de baja definitiva
     * para este ciclo de vida de la cuenta.
     *
     * Si la operación técnica falla, deberá utilizarse
     * el flujo explícito de reintento en lugar de crear
     * otra operación de baja independiente.
     */
    const claveIdempotencia = this.buildManualTerminationIdempotencyKey({
      empresaId: params.empresaId,
      cuentaPppoeId: params.cuentaPppoeId,
    });

    return this.provisionamiento.darDeBajaServicio({
      empresaId: params.empresaId,
      cuentaPppoeId: params.cuentaPppoeId,
      claveIdempotencia,
      motivo: params.motivo.trim(),
      actor: {
        origen: OrigenOperacionPppoe.OPERADOR,
        iniciadoPorId: params.actor.operadorId,
        operadorNombre: params.actor.operadorNombre ?? null,
        ipOrigen: params.actor.ipOrigen ?? null,
        userAgent: params.actor.userAgent ?? null,
      },
    });
  }

  /**
   * Valida la solicitud administrativa de baja
   * antes de realizar la reautenticación.
   *
   * Las reglas de estado de la cuenta pertenecen
   * posteriormente al caso de uso de eliminación.
   */
  private validateManualTermination(
    params: AccionManualCuentaPppoeBaseParams & {
      contrasenaActual: string;
    },
  ): void {
    if (!Number.isInteger(params.empresaId) || params.empresaId <= 0) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'empresaId debe ser un entero positivo.',
      );
    }

    if (!Number.isInteger(params.cuentaPppoeId) || params.cuentaPppoeId <= 0) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'cuentaPppoeId debe ser un entero positivo.',
      );
    }

    if (typeof params.motivo !== 'string' || params.motivo.trim().length < 5) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'El motivo de baja debe contener al menos 5 caracteres.',
      );
    }

    if (
      typeof params.contrasenaActual !== 'string' ||
      !params.contrasenaActual.trim()
    ) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'La contraseña actual es obligatoria para dar de baja la cuenta PPPoE.',
      );
    }
  }

  /**
   * Genera una clave determinista para la baja definitiva.
   *
   * No depende del navegador ni del controlador.
   *
   * Una misma cuenta solamente puede originar una
   * intención inicial de baja manual.
   *
   * Los fallos posteriores se resuelven mediante
   * el flujo formal de reintentos PPPoE.
   */
  private buildManualTerminationIdempotencyKey(params: {
    empresaId: number;

    cuentaPppoeId: number;
  }): string {
    return [
      'pppoe-baja-manual',
      `empresa:${params.empresaId}`,
      `cuenta:${params.cuentaPppoeId}`,
      'eliminar-secret',
      'v1',
    ].join(':');
  }

  /**
   * Validaciones comunes para acciones administrativas
   * directas sobre una cuenta PPPoE.
   */
  private validateManualAccountAction(
    params: AccionManualCuentaPppoeConIdempotenciaParams,
    accion: 'suspensión' | 'reactivación' | 'cambio de plan',
  ): void {
    if (!Number.isInteger(params.empresaId) || params.empresaId <= 0) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'empresaId debe ser un entero positivo.',
      );
    }

    if (!Number.isInteger(params.cuentaPppoeId) || params.cuentaPppoeId <= 0) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'cuentaPppoeId debe ser un entero positivo.',
      );
    }

    if (
      typeof params.claveIdempotencia !== 'string' ||
      !params.claveIdempotencia.trim()
    ) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'claveIdempotencia es obligatoria.',
      );
    }

    if (typeof params.motivo !== 'string' || params.motivo.trim().length < 5) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        `El motivo de ${accion} debe contener al menos 5 caracteres.`,
      );
    }
  }
  private requireOperationId(operacion: PppoeOperacionReadModel): number {
    if (operacion.id === null) {
      throw new ProvisionamientoPppoeEstadoInvalidoError(
        'La operación PPPoE autorizada no contiene identificador persistido.',
      );
    }

    return operacion.id;
  }

  private validateActor(actor: ActorAdministrativoPppoe): void {
    if (!actor) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'El actor administrativo es obligatorio.',
      );
    }

    if (!Number.isInteger(actor.operadorId) || actor.operadorId <= 0) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'actor.operadorId debe ser un entero positivo.',
      );
    }
  }

  /**
   * Una nueva ejecución de BAJA MANUAL debe confirmar
   * nuevamente la identidad del operador.
   */
  private validateManualTerminationRetryPassword(
    contrasenaActual: string | null | undefined,
  ): void {
    if (typeof contrasenaActual !== 'string' || !contrasenaActual.trim()) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'La contraseña actual es obligatoria para reintentar una baja manual PPPoE.',
      );
    }
  }

  /**
   * Validaciones administrativas básicas antes de
   * consultar o crear el nuevo intento.
   */
  private validateRetryRequest(params: ReintentarPppoeAdminParams): void {
    if (!Number.isInteger(params.empresaId) || params.empresaId <= 0) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'empresaId debe ser un entero positivo.',
      );
    }

    if (!Number.isInteger(params.operacionId) || params.operacionId <= 0) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'operacionId debe ser un entero positivo.',
      );
    }

    if (
      typeof params.claveIdempotencia !== 'string' ||
      !params.claveIdempotencia.trim()
    ) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'claveIdempotencia es obligatoria.',
      );
    }

    if (params.claveIdempotencia.trim().length > 200) {
      throw new ProvisionamientoPppoeDatosInvalidosError(
        'claveIdempotencia no puede superar 200 caracteres.',
      );
    }
  }
}
