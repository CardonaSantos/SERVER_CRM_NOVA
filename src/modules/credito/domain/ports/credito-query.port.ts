import { Paginacion, ResultadoPaginado } from 'src/common/hexagonal/paginacion';

import { EstadoCredito } from '../enums/credito.enum';
import {
  CreditoConCuotas,
  CreditoConPagos,
  CreditoFiltros,
} from '../read-models/credito.read-model';

export const CREDITO_QUERY = Symbol('CREDITO_QUERY');

export interface CreditoQueryPort {
  /** Más reciente primero por omisión. */
  findMany(
    filtros: CreditoFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<CreditoConCuotas>>;

  /** Cuántos hay por estado con los mismos filtros, sin el de estado. */
  contarPorEstado(
    filtros: Omit<CreditoFiltros, 'estados' | 'sortDir'>,
  ): Promise<Record<EstadoCredito, number>>;

  findById(id: number): Promise<CreditoConPagos | null>;
}
