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
  CasoMoraFiltros,
  CasoMoraListItem,
} from '../../domain/read-models/caso-mora.read-model';

export type ListarCasosMoraInput = CasoMoraFiltros & {
  page?: number;
  limit?: number;
};

/** Casos de mora con filtros, del más nuevo al más antiguo por defecto. */
@Injectable()
export class ListarCasosMoraUseCase {
  constructor(
    @Inject(COBRANZA_QUERY) private readonly consultas: CobranzaQueryPort,
  ) {}

  execute(
    input: ListarCasosMoraInput,
  ): Promise<ResultadoPaginado<CasoMoraListItem>> {
    const { page, limit, ...filtros } = input;
    return this.consultas.findCasos(
      filtros,
      normalizarPaginacion({ page, limit }),
    );
  }
}
