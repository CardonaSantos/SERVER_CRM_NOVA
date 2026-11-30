import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import { ConfiguracionCorteZonaReadModel } from 'src/modules/zona-facturacion/public/zona-facturacion.types';
import {
  LOTE_CORTE_REPOSITORY,
  LoteCorteRepositoryPort,
} from '../../domain/ports/lote-corte-repository.port';
import {
  esEjecutable,
  zonaCorta,
} from '../../domain/policies/lote-ejecutable.policy';
import { COBRANZA_CONFIG, CobranzaConfig } from '../ports/cobranza-config.port';

export type LotesPorEjecutar = {
  /** false: hay lotes listos pero el interruptor está apagado. */
  corteActivo: boolean;
  loteIds: number[];
};

/** Lotes de la zona que el corte puede tomar ahora. */
@Injectable()
export class ListarLotesPorEjecutarUseCase {
  constructor(
    @Inject(LOTE_CORTE_REPOSITORY)
    private readonly lotes: LoteCorteRepositoryPort,
    @Inject(COBRANZA_CONFIG) private readonly config: CobranzaConfig,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  async execute(
    zona: ConfiguracionCorteZonaReadModel,
  ): Promise<LotesPorEjecutar> {
    const loteIds: number[] = [];
    if (zonaCorta(zona.modoCorte)) {
      for (const lote of await this.lotes.abiertosDeZona(zona.zonaId)) {
        const renglones = await this.lotes.renglones(lote.id!);
        const listo = esEjecutable(
          lote,
          renglones,
          zona.maxReintentosCorte,
          this.reloj.ahora(),
        );
        if (listo) loteIds.push(lote.id!);
      }
    }
    return { corteActivo: this.config.corteActivo, loteIds };
  }
}
