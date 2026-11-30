import { Inject, Injectable } from '@nestjs/common';
import {
  normalizarPaginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import {
  COBRANZA_QUERY,
  CobranzaQueryPort,
} from '../../domain/ports/cobranza-query.port';
import {
  LoteCorteFiltros,
  LoteCorteListItem,
} from '../../domain/read-models/lote-corte.read-model';

export type ListarLotesCorteInput = LoteCorteFiltros & {
  page?: number;
  limit?: number;
};

/** Lotes de corte con sus conteos por estado, del más reciente al más antiguo por defecto. */
@Injectable()
export class ListarLotesCorteUseCase {
  constructor(
    @Inject(COBRANZA_QUERY) private readonly consultas: CobranzaQueryPort,
  ) {}

  execute(
    input: ListarLotesCorteInput,
  ): Promise<ResultadoPaginado<LoteCorteListItem>> {
    const { page, limit, ...filtros } = input;
    return this.consultas.findLotes(
      filtros,
      normalizarPaginacion({ page, limit }),
    );
  }
}
