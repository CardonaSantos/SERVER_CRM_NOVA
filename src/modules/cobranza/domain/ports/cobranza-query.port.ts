import { Paginacion, ResultadoPaginado } from 'src/common/hexagonal/paginacion';
import {
  CasoMoraDetalle,
  CasoMoraFiltros,
  CasoMoraListItem,
} from '../read-models/caso-mora.read-model';
import {
  LoteCorteDetalle,
  LoteCorteFiltros,
  LoteCorteListItem,
} from '../read-models/lote-corte.read-model';

export const COBRANZA_QUERY = Symbol('COBRANZA_QUERY');

/** Lo que muestra la oficina: casos de mora y lotes de corte. */
export interface CobranzaQueryPort {
  findCasos(
    filtros: CasoMoraFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<CasoMoraListItem>>;

  findCaso(id: number): Promise<CasoMoraDetalle | null>;

  findLotes(
    filtros: LoteCorteFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<LoteCorteListItem>>;

  findLote(id: number): Promise<LoteCorteDetalle | null>;
}
