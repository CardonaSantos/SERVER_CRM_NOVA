import type { MatrizPagosReporteFilters } from '../../filters/matriz-pagos-reporte/matriz-pagos-reporte-filters';

import type {
  MatrizPagosClienteInfo,
  MatrizPagosFacturaRow,
} from '../../read-models/matriz-pagos-reporte/matriz-pagos-reporte-data';

export interface MatrizPagosReporteQueryPort {
  /** Facturas (sin anuladas) de los periodos para clientes que cumplen los filtros. */
  findFacturas(
    filters: MatrizPagosReporteFilters,
  ): Promise<MatrizPagosFacturaRow[]>;

  findClientes(clienteIds: number[]): Promise<MatrizPagosClienteInfo[]>;
}

export const MATRIZ_PAGOS_REPORTE_QUERY_PORT = Symbol(
  'MATRIZ_PAGOS_REPORTE_QUERY_PORT',
);
