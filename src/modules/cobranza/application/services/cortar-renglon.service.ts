import { Inject, Injectable, Logger } from '@nestjs/common';
import { DomainError } from 'src/common/hexagonal/domain-error';
import { fechaNegocioDe } from 'src/common/reloj/fecha-negocio';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import {
  MENSAJERIA_CLIENTE,
  MensajeriaClienteFacadePort,
} from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.facade.port';
import { TipoComunicacion } from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';
import { OrigenOperacionPppoe } from 'src/modules/pppoe-auditoria/public/pppoe-auditoria.types';
import {
  EjecutarOperacionPppoeResult,
  PPPOE_PROVISIONAMIENTO,
  PppoeProvisionamientoPort,
} from 'src/modules/pppoe-automatizacion/public/pppoe-provisionamiento.port';
import { EstadoOperacionPppoe } from 'src/modules/pppoe-operacion/public/pppoe-operacion.types';
import { CasoMoraEntity } from '../../domain/entities/caso-mora.entity';
import { RenglonCorteEntity } from '../../domain/entities/renglon-corte.entity';
import {
  EstadoCasoMora,
  MotivoCierreCasoMora,
} from '../../domain/enums/caso-mora.enum';
import {
  CodigoRenglonCorte,
  EstadoRenglonCorte,
} from '../../domain/enums/lote-corte.enum';
import {
  CARTERA_MORA_QUERY,
  CarteraMoraQueryPort,
  ClienteParaCorte,
} from '../../domain/ports/cartera-mora-query.port';
import {
  CASO_MORA_REPOSITORY,
  CasoMoraRepositoryPort,
} from '../../domain/ports/caso-mora-repository.port';
import {
  LOTE_CORTE_REPOSITORY,
  LoteCorteRepositoryPort,
} from '../../domain/ports/lote-corte-repository.port';
import {
  accionDeCorte,
  claveAvisoSuspension,
  claveCorte,
  codigoDeFalloPppoe,
  motivoDeCorte,
  variablesSuspension,
} from '../../domain/policies/ejecucion-corte.policy';
import { SIN_DEUDA_VENCIDA } from '../../domain/policies/morosidad.policy';
import { motivoCierreEnEvaluacion } from '../../domain/policies/seguimiento-caso.policy';
import { COBRANZA_CONFIG, CobranzaConfig } from '../ports/cobranza-config.port';
import {
  COBRANZA_EVENTOS,
  CobranzaEventosPort,
} from '../ports/cobranza-eventos.port';

export type ResultadoCorteRenglon = {
  resultado: 'SUSPENDIDO' | 'FALLIDO' | 'BLOQUEADO' | 'PAGADO' | 'OMITIDO';
  codigo: CodigoRenglonCorte | null;
};

type Intento = {
  acceso: AccesoElegido;
  /** Operación fallida sobre la que se reintenta; null en un corte nuevo. */
  reintentoDe: number | null;
};

type AccesoElegido = {
  accesoInternetId: number;
  cuentaPppoeId: number | null;
  mikrotikRouterId: number | null;
};

/**
 * Corta un cliente de un lote: revalida justo antes (§3.6), toma el renglón,
 * pide la suspensión PPPoE con una clave fija por intento y, si el router
 * confirmó, deja renglón y caso suspendidos con su aviso encolado.
 */
@Injectable()
export class CortarRenglonService {
  private readonly logger = new Logger(CortarRenglonService.name);

  constructor(
    @Inject(CASO_MORA_REPOSITORY)
    private readonly casos: CasoMoraRepositoryPort,
    @Inject(LOTE_CORTE_REPOSITORY)
    private readonly lotes: LoteCorteRepositoryPort,
    @Inject(CARTERA_MORA_QUERY)
    private readonly cartera: CarteraMoraQueryPort,
    @Inject(PPPOE_PROVISIONAMIENTO)
    private readonly pppoe: PppoeProvisionamientoPort,
    @Inject(MENSAJERIA_CLIENTE)
    private readonly mensajeria: MensajeriaClienteFacadePort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
    @Inject(COBRANZA_CONFIG) private readonly config: CobranzaConfig,
    @Inject(COBRANZA_EVENTOS)
    private readonly eventos: CobranzaEventosPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  /**
   * Cierra el renglón y su caso si ya no corresponde cortar (pagó, excluido,
   * ya no elegible). `null` si sigue en pie.
   */
  async descartarSiNoAplica(
    renglon: RenglonCorteEntity,
    caso: CasoMoraEntity,
  ): Promise<ResultadoCorteRenglon | null> {
    const ids = [caso.clienteId];
    const [situaciones, resumenes] = await Promise.all([
      this.cartera.situaciones(ids),
      this.cartera.resumenesMora(ids, this.reloj.fechaOperativa()),
    ]);
    const motivo = motivoCierreEnEvaluacion({
      caso: {
        facturacionZonaId: caso.facturacionZonaId,
        simulado: caso.simulado,
        umbralAplicado: caso.umbralAplicado,
      },
      situacion: situaciones.get(caso.clienteId) ?? null,
      resumen: resumenes.get(caso.clienteId) ?? SIN_DEUDA_VENCIDA,
      zonaSimula: false,
    });
    if (!motivo) return null;

    const ahora = this.reloj.ahora();
    const previo = renglon.estado;
    const pagado = motivo === MotivoCierreCasoMora.PAGO;
    if (pagado) renglon.omitirPagado(ahora);
    else renglon.omitir(CodigoRenglonCorte.CLIENTE_NO_ELEGIBLE, ahora);
    caso.cerrarDesdeLote(motivo, ahora);

    await this.unidad.ejecutar(async () => {
      await this.lotes.guardarRenglon(renglon, previo);
      await this.casos.guardar(caso, EstadoCasoMora.EN_COLA);
    });
    this.emitir(caso);
    return {
      resultado: pagado ? 'PAGADO' : 'OMITIDO',
      codigo: pagado ? null : CodigoRenglonCorte.CLIENTE_NO_ELEGIBLE,
    };
  }

  /** `null` si el renglón o su caso cambiaron y no hay nada que hacer. */
  async cortar(
    renglon: RenglonCorteEntity,
  ): Promise<ResultadoCorteRenglon | null> {
    const caso = await this.casos.findById(renglon.toPrimitives().casoMoraId);
    if (!caso || caso.estado !== EstadoCasoMora.EN_COLA) return null;

    const descartado = await this.descartarSiNoAplica(renglon, caso);
    if (descartado) return descartado;

    const [accesos, clientes] = await Promise.all([
      this.cartera.accesosPppoe([renglon.clienteId]),
      this.cartera.clientesParaCorte([renglon.clienteId]),
    ]);
    const cliente = clientes.get(renglon.clienteId);
    if (!cliente) return null;

    const accion = accionDeCorte(
      accesos.get(renglon.clienteId) ?? [],
      renglon.pppoeOperacionId,
    );
    // Retomado sin operación anotada: la misma clave devuelve la que se haya creado.
    const retomado = renglon.estado === EstadoRenglonCorte.EN_PROCESO;
    const instantanea = renglon.toPrimitives();
    if (
      retomado &&
      accion.accion === 'OMITIR' &&
      instantanea.cuentaPppoeId !== null
    ) {
      return this.ejecutar(renglon, caso, cliente, {
        reintentoDe: null,
        acceso: {
          accesoInternetId: instantanea.accesoInternetId!,
          cuentaPppoeId: instantanea.cuentaPppoeId,
          mikrotikRouterId: instantanea.mikrotikRouterId,
        },
      });
    }

    if (accion.accion === 'OMITIR') {
      return this.omitir(renglon, caso, accion.codigo);
    }
    if (accion.accion === 'YA_SUSPENDIDA') {
      return this.confirmar(renglon, caso, cliente, null, renglon.estado);
    }
    return this.ejecutar(renglon, caso, cliente, {
      acceso: accion.acceso,
      reintentoDe: accion.accion === 'REINTENTAR' ? accion.operacionId : null,
    });
  }

  private async omitir(
    renglon: RenglonCorteEntity,
    caso: CasoMoraEntity,
    codigo: CodigoRenglonCorte,
  ): Promise<ResultadoCorteRenglon> {
    const ahora = this.reloj.ahora();
    const previo = renglon.estado;
    renglon.omitir(codigo, ahora);
    caso.volverAAbierto(ahora);
    await this.unidad.ejecutar(async () => {
      await this.lotes.guardarRenglon(renglon, previo);
      await this.casos.guardar(caso, EstadoCasoMora.EN_COLA);
    });
    this.emitir(caso);
    return { resultado: 'OMITIDO', codigo };
  }

  private async ejecutar(
    renglon: RenglonCorteEntity,
    caso: CasoMoraEntity,
    cliente: ClienteParaCorte,
    intento: Intento,
  ): Promise<ResultadoCorteRenglon> {
    // Se persiste que está en proceso antes de tocar el router (§5.6).
    if (renglon.estado !== EstadoRenglonCorte.EN_PROCESO) {
      const previo = renglon.estado;
      renglon.usarCuenta(intento.acceso);
      renglon.iniciar(this.reloj.ahora());
      await this.lotes.guardarRenglon(renglon, previo);
    }

    let resultado: EjecutarOperacionPppoeResult;
    try {
      resultado = await this.pedirSuspension(renglon, caso, cliente, intento);
    } catch (error) {
      const codigo =
        error instanceof DomainError && error.codigo.includes('RECUPERACION')
          ? CodigoRenglonCorte.REQUIERE_RECUPERACION
          : CodigoRenglonCorte.PPPOE_FALLIDA;
      this.logger.error(
        `Corte del renglón ${renglon.id} falló: ${
          error instanceof DomainError ? error.codigo : 'ERROR_INTERNO'
        }`,
      );
      return this.fallar(renglon, codigo, null);
    }

    if (resultado.estadoOperacion === EstadoOperacionPppoe.EXITOSA) {
      return this.confirmar(
        renglon,
        caso,
        cliente,
        resultado.operacionId,
        EstadoRenglonCorte.EN_PROCESO,
      );
    }
    const terminada =
      resultado.estadoOperacion === EstadoOperacionPppoe.FALLIDA ||
      resultado.estadoOperacion === EstadoOperacionPppoe.PARCIAL ||
      resultado.estadoOperacion === EstadoOperacionPppoe.CANCELADA;
    return this.fallar(
      renglon,
      terminada
        ? codigoDeFalloPppoe(resultado.errorCodigo)
        : CodigoRenglonCorte.REQUIERE_RECUPERACION,
      resultado.operacionId,
    );
  }

  private pedirSuspension(
    renglon: RenglonCorteEntity,
    caso: CasoMoraEntity,
    cliente: ClienteParaCorte,
    intento: Intento,
  ): Promise<EjecutarOperacionPppoeResult> {
    const enviado = caso.avisoEnviadoEn;
    const motivo = motivoDeCorte({
      facturasVencidas: caso.facturasVencidas,
      fechaAviso: enviado && fechaNegocioDe(enviado),
      diasGracia: caso.diasGraciaAplicados,
    });
    const claveIdempotencia = claveCorte(renglon.id!, renglon.intentos);
    const actor = {
      origen: OrigenOperacionPppoe.COBRANZA_AUTOMATICA,
      iniciadoPorId: null,
    };

    return intento.reintentoDe !== null
      ? this.pppoe.reintentarOperacion({
          empresaId: cliente.empresaId,
          operacionId: intento.reintentoDe,
          claveIdempotencia,
          motivo,
          actor,
        })
      : this.pppoe.suspenderServicio({
          empresaId: cliente.empresaId,
          cuentaPppoeId: intento.acceso.cuentaPppoeId!,
          claveIdempotencia,
          motivo,
          actor,
        });
  }

  /** Renglón y caso suspendidos y el aviso encolado, todo junto. */
  private async confirmar(
    renglon: RenglonCorteEntity,
    caso: CasoMoraEntity,
    cliente: ClienteParaCorte,
    operacionId: number | null,
    previo: EstadoRenglonCorte,
  ): Promise<ResultadoCorteRenglon> {
    const ahora = this.reloj.ahora();
    renglon.suspendido(operacionId, ahora);
    caso.marcarSuspendido(ahora);
    await this.unidad.ejecutar(async () => {
      await this.lotes.guardarRenglon(renglon, previo);
      await this.casos.guardar(caso, EstadoCasoMora.EN_COLA);
      await this.mensajeria.encolarComunicacion({
        claveIdempotencia: claveAvisoSuspension(renglon.id!),
        clienteId: caso.clienteId,
        tipo: TipoComunicacion.SUSPENSION,
        plantilla: this.config.plantillaSuspension,
        variables: variablesSuspension({
          nombre: cliente.nombre,
          facturasVencidas: caso.facturasVencidas,
          montoVencido: caso.montoVencido,
        }),
        casoMoraId: caso.id,
        renglonCorteId: renglon.id,
      });
    });
    this.emitir(caso);
    return { resultado: 'SUSPENDIDO', codigo: null };
  }

  private async fallar(
    renglon: RenglonCorteEntity,
    codigo: CodigoRenglonCorte,
    operacionId: number | null,
  ): Promise<ResultadoCorteRenglon> {
    renglon.fallido(codigo, operacionId, this.reloj.ahora());
    await this.lotes.guardarRenglon(renglon, EstadoRenglonCorte.EN_PROCESO);
    return {
      resultado:
        codigo === CodigoRenglonCorte.ROUTER_SIN_RESPUESTA
          ? 'BLOQUEADO'
          : 'FALLIDO',
      codigo,
    };
  }

  private emitir(caso: CasoMoraEntity): void {
    this.eventos.casoCambiado({
      casoId: caso.id!,
      clienteId: caso.clienteId,
    });
  }
}
