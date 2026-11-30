import { Inject, Injectable, Logger } from '@nestjs/common';
import { DomainError } from 'src/common/hexagonal/domain-error';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import { ConfiguracionCorteZonaReadModel } from 'src/modules/zona-facturacion/public/zona-facturacion.types';
import { LoteCorteEntity } from '../../domain/entities/lote-corte.entity';
import { RenglonCorteEntity } from '../../domain/entities/renglon-corte.entity';
import {
  EstadoLoteCorte,
  EstadoRenglonCorte,
  TipoEventoLoteCorte,
} from '../../domain/enums/lote-corte.enum';
import { CobranzaRenglonEstadoInvalidoError } from '../../domain/errors/cobranza.errors';
import {
  LOTE_CORTE_REPOSITORY,
  LoteCorteRepositoryPort,
} from '../../domain/ports/lote-corte-repository.port';
import { esEjecutable } from '../../domain/policies/lote-ejecutable.policy';
import {
  AVISOS_OFICINA,
  AvisosOficinaPort,
} from '../ports/avisos-oficina.port';
import { COBRANZA_CONFIG, CobranzaConfig } from '../ports/cobranza-config.port';
import {
  COBRANZA_EVENTOS,
  CobranzaEventosPort,
} from '../ports/cobranza-eventos.port';
import {
  codigoDeError,
  ErrorCobranza,
} from '../services/actualizar-avisos-mora.service';
import {
  CortarRenglonService,
  ResultadoCorteRenglon,
} from '../services/cortar-renglon.service';

export type EjecutarLoteCorteInput = {
  loteId: number;
  zona: ConfiguracionCorteZonaReadModel;
  /** false para parar cuanto antes (se perdió el candado o la ventana). */
  continuar: () => boolean;
};

export type EjecutarLoteCorteResult = {
  resultado: 'APAGADO' | 'NADA_QUE_HACER' | 'EJECUTADO';
  conteo: Partial<Record<ResultadoCorteRenglon['resultado'], number>>;
  errores: ErrorCobranza[];
  interrumpido: boolean;
};

/**
 * Corta los clientes de un lote aprobado (§5.5): router por router y de uno en
 * uno. Si un router no responde, el resto de sus clientes queda bloqueado sin
 * intentarlo. Con el interruptor apagado no toca nada.
 */
@Injectable()
export class EjecutarLoteCorteUseCase {
  private readonly logger = new Logger(EjecutarLoteCorteUseCase.name);

  constructor(
    @Inject(LOTE_CORTE_REPOSITORY)
    private readonly lotes: LoteCorteRepositoryPort,
    @Inject(COBRANZA_CONFIG) private readonly config: CobranzaConfig,
    @Inject(COBRANZA_EVENTOS)
    private readonly eventos: CobranzaEventosPort,
    @Inject(AVISOS_OFICINA) private readonly avisos: AvisosOficinaPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
    private readonly renglonDe: CortarRenglonService,
  ) {}

  async execute(
    input: EjecutarLoteCorteInput,
  ): Promise<EjecutarLoteCorteResult> {
    const salida: EjecutarLoteCorteResult = {
      resultado: 'NADA_QUE_HACER',
      conteo: {},
      errores: [],
      interrumpido: false,
    };
    if (!this.config.corteActivo) return { ...salida, resultado: 'APAGADO' };

    const lote = await this.lotes.findById(input.loteId);
    if (!lote || lote.facturacionZonaId !== input.zona.zonaId) return salida;

    const maximo = input.zona.maxReintentosCorte;
    const renglones = await this.lotes.renglones(input.loteId);
    if (!esEjecutable(lote, renglones, maximo, this.reloj.ahora())) {
      return salida;
    }
    const porEjecutar = renglones
      .filter((r) => r.porEjecutar(maximo))
      .sort(
        (a, b) =>
          (a.mikrotikRouterId ?? 0) - (b.mikrotikRouterId ?? 0) ||
          a.id! - b.id!,
      );

    await this.reclamar(lote);
    if (porEjecutar.length > 0) {
      await this.lotes.registrarEvento({
        loteId: input.loteId,
        tipo: TipoEventoLoteCorte.EJECUCION_INICIADA,
        usuarioId: null,
        detalle: { porIntentar: porEjecutar.length },
        fecha: this.reloj.ahora(),
      });
      this.eventos.loteCambiado({ loteId: input.loteId });
    }

    await this.cortarTodos(lote, porEjecutar, input.continuar, salida);
    await this.terminar(lote, salida);
    return { ...salida, resultado: 'EJECUTADO' };
  }

  /** Toma el lote; también sirve de señal de vida mientras se ejecuta. */
  private async reclamar(lote: LoteCorteEntity): Promise<void> {
    const previo = lote.estado;
    lote.iniciarEjecucion(this.reloj.ahora());
    await this.lotes.guardar(lote, previo);
  }

  private async cortarTodos(
    lote: LoteCorteEntity,
    renglones: readonly RenglonCorteEntity[],
    continuar: () => boolean,
    salida: EjecutarLoteCorteResult,
  ): Promise<void> {
    const sinRespuesta = new Set<number>();

    for (const renglon of renglones) {
      if (!continuar()) {
        salida.interrumpido = true;
        return;
      }
      await this.reclamar(lote);
      const router = renglon.mikrotikRouterId;
      try {
        if (
          router !== null &&
          sinRespuesta.has(router) &&
          renglon.estado !== EstadoRenglonCorte.EN_PROCESO
        ) {
          const previo = renglon.estado;
          renglon.bloquearSinIntentar(this.reloj.ahora());
          await this.lotes.guardarRenglon(renglon, previo);
          contar(salida, 'BLOQUEADO');
          continue;
        }

        const corte = await this.renglonDe.cortar(renglon);
        if (!corte) continue;
        contar(salida, corte.resultado);
        const usado = renglon.mikrotikRouterId;
        if (corte.resultado === 'BLOQUEADO' && usado !== null) {
          sinRespuesta.add(usado);
        }
        if (corte.codigo && corte.resultado !== 'OMITIDO') {
          salida.errores.push({
            referencia: `renglon-${renglon.id}`,
            codigo: corte.codigo,
          });
        }
      } catch (error) {
        // Excluido o tomado por otro mientras tanto: no es un fallo.
        if (error instanceof CobranzaRenglonEstadoInvalidoError) continue;
        salida.errores.push({
          referencia: `renglon-${renglon.id}`,
          codigo: codigoDeError(error),
        });
        if (!(error instanceof DomainError)) {
          this.logger.error(`Renglón ${renglon.id} sin cortar`, error);
        }
      }
    }
  }

  private async terminar(
    lote: LoteCorteEntity,
    salida: EjecutarLoteCorteResult,
  ): Promise<void> {
    const loteId = lote.id!;
    const finales = await this.lotes.renglones(loteId);
    const hayPendientes = finales.some((r) => r.activo);
    const ahora = this.reloj.ahora();
    lote.terminarEjecucion(hayPendientes, ahora);
    await this.lotes.guardar(lote, EstadoLoteCorte.EN_EJECUCION);
    await this.lotes.registrarEvento({
      loteId,
      tipo: TipoEventoLoteCorte.EJECUCION_TERMINADA,
      usuarioId: null,
      detalle: { ...salida.conteo },
      fecha: ahora,
    });
    this.eventos.loteCambiado({ loteId });

    const suspendidos = salida.conteo.SUSPENDIDO ?? 0;
    const conProblema =
      (salida.conteo.FALLIDO ?? 0) + (salida.conteo.BLOQUEADO ?? 0);
    if (suspendidos + conProblema > 0) {
      await this.avisos.loteEjecutado({ loteId, suspendidos, conProblema });
    }
  }
}

function contar(
  salida: EjecutarLoteCorteResult,
  resultado: ResultadoCorteRenglon['resultado'],
): void {
  salida.conteo[resultado] = (salida.conteo[resultado] ?? 0) + 1;
}
