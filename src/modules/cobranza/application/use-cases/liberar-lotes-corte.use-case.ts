import { Inject, Injectable, Logger } from '@nestjs/common';
import { DomainError } from 'src/common/hexagonal/domain-error';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import { ConfiguracionCorteZonaReadModel } from 'src/modules/zona-facturacion/public/zona-facturacion.types';
import { LoteCorteEntity } from '../../domain/entities/lote-corte.entity';
import { EstadoCasoMora } from '../../domain/enums/caso-mora.enum';
import {
  EstadoLoteCorte,
  TipoEventoLoteCorte,
} from '../../domain/enums/lote-corte.enum';
import {
  CASO_MORA_REPOSITORY,
  CasoMoraRepositoryPort,
} from '../../domain/ports/caso-mora-repository.port';
import {
  LOTE_CORTE_REPOSITORY,
  LoteCorteRepositoryPort,
} from '../../domain/ports/lote-corte-repository.port';
import {
  ejecucionAbandonada,
  zonaCorta,
} from '../../domain/policies/lote-ejecutable.policy';
import {
  codigoDeError,
  ErrorCobranza,
} from '../services/actualizar-avisos-mora.service';
import { CancelarLoteService } from '../services/cancelar-lote.service';
import { CortarRenglonService } from '../services/cortar-renglon.service';

export const MOTIVO_VENCIDO = 'Venció sin aprobarse.';
export const MOTIVO_ZONA_NO_CORTA = 'La zona dejó de cortar.';

export type LiberarLotesCorteInput = {
  zonaId: number;
  /** null: la zona está desactivada o ya no tiene configuración. */
  zona: ConfiguracionCorteZonaReadModel | null;
  /** `YYYY-MM-DD` de la jornada. */
  fechaOperativa: string;
};

export type LiberarLotesCorteResult = {
  cancelados: number;
  /** Renglones sin intentos que se cerraron porque pagaron o no aplican. */
  descartados: number;
  errores: ErrorCobranza[];
};

/**
 * Limpieza diaria antes de armar el lote nuevo: cancela los que nadie aprobó
 * ese día y los de zonas que dejaron de cortar, y cierra los renglones sin
 * intentos de quienes ya pagaron.
 */
@Injectable()
export class LiberarLotesCorteUseCase {
  private readonly logger = new Logger(LiberarLotesCorteUseCase.name);

  constructor(
    @Inject(CASO_MORA_REPOSITORY)
    private readonly casos: CasoMoraRepositoryPort,
    @Inject(LOTE_CORTE_REPOSITORY)
    private readonly lotes: LoteCorteRepositoryPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
    private readonly cancelacion: CancelarLoteService,
    private readonly renglonDe: CortarRenglonService,
  ) {}

  async execute(
    input: LiberarLotesCorteInput,
  ): Promise<LiberarLotesCorteResult> {
    const salida: LiberarLotesCorteResult = {
      cancelados: 0,
      descartados: 0,
      errores: [],
    };
    const corta = input.zona !== null && zonaCorta(input.zona.modoCorte);

    for (const lote of await this.lotes.abiertosDeZona(input.zonaId)) {
      try {
        const enVuelo = lote.estado === EstadoLoteCorte.EN_EJECUCION;
        if (enVuelo && !ejecucionAbandonada(lote, this.reloj.ahora())) {
          continue;
        }
        if (!corta) {
          if (enVuelo) await this.terminar(lote, true);
          await this.cancelacion.cancelar(lote, null, MOTIVO_ZONA_NO_CORTA);
          salida.cancelados++;
        } else if (
          lote.estado === EstadoLoteCorte.PENDIENTE_APROBACION &&
          lote.fechaOperativa < input.fechaOperativa
        ) {
          await this.cancelacion.cancelar(lote, null, MOTIVO_VENCIDO);
          salida.cancelados++;
        } else if (lote.estado === EstadoLoteCorte.COMPLETADO_CON_PENDIENTES) {
          await this.descartarAgotados(
            lote,
            input.zona!.maxReintentosCorte,
            salida,
          );
        }
      } catch (error) {
        salida.errores.push({
          referencia: `lote-${lote.id}`,
          codigo: codigoDeError(error),
        });
        if (!(error instanceof DomainError)) {
          this.logger.error(`Lote ${lote.id} sin liberar`, error);
        }
      }
    }
    return salida;
  }

  /** Los que agotaron intentos ya no los revalida la ejecución. */
  private async descartarAgotados(
    lote: LoteCorteEntity,
    maximo: number,
    salida: LiberarLotesCorteResult,
  ): Promise<void> {
    const agotados = (await this.lotes.renglones(lote.id!)).filter(
      (r) => r.activo && !r.porEjecutar(maximo),
    );
    for (const renglon of agotados) {
      const caso = await this.casos.findById(renglon.toPrimitives().casoMoraId);
      if (!caso || caso.estado !== EstadoCasoMora.EN_COLA) continue;
      if (await this.renglonDe.descartarSiNoAplica(renglon, caso)) {
        salida.descartados++;
      }
    }
    const quedan = (await this.lotes.renglones(lote.id!)).some((r) => r.activo);
    if (!quedan) await this.terminar(lote, false);
  }

  private async terminar(
    lote: LoteCorteEntity,
    hayPendientes: boolean,
  ): Promise<void> {
    const previo = lote.estado;
    const ahora = this.reloj.ahora();
    lote.terminarEjecucion(hayPendientes, ahora);
    await this.lotes.guardar(lote, previo);
    await this.lotes.registrarEvento({
      loteId: lote.id!,
      tipo: TipoEventoLoteCorte.EJECUCION_TERMINADA,
      usuarioId: null,
      fecha: ahora,
    });
  }
}
