import { Paginacion, ResultadoPaginado } from 'src/common/hexagonal/paginacion';
import {
  CasoMoraDetalle,
  CasoMoraFiltros,
  CasoMoraListItem,
  ContadoresCasos,
  FiltrosContadoresCasos,
} from '../read-models/caso-mora.read-model';
import {
  ContadoresLotes,
  FiltrosContadoresLotes,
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

  contarCasos(filtros: FiltrosContadoresCasos): Promise<ContadoresCasos>;

  contarLotes(filtros: FiltrosContadoresLotes): Promise<ContadoresLotes>;

  findCaso(id: number): Promise<CasoMoraDetalle | null>;

  findLotes(
    filtros: LoteCorteFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<LoteCorteListItem>>;

  findLote(id: number): Promise<LoteCorteDetalle | null>;
}
