import type { MorosidadReporteFilters } from '../../filters/morosidad-reporte/morosidad-reporte-filters';

import type {
  MorosidadCasoRow,
  MorosidadClienteInfo,
  MorosidadFacturaRow,
  MorosidadZonaInfo,
} from '../../read-models/morosidad-reporte/morosidad-reporte-data';

export interface MorosidadReporteQueryPort {
  /** Facturas vencidas de clientes que cumplen los filtros de zona, sector y cobranza. */
  findFacturasVencidas(
    filters: MorosidadReporteFilters,
  ): Promise<MorosidadFacturaRow[]>;

  findClientes(clienteIds: number[]): Promise<MorosidadClienteInfo[]>;

  /** Casos de mora en curso (ABIERTO, EN_COLA, SUSPENDIDO) de las zonas pedidas. */
  findCasosActivos(zonaIds: number[]): Promise<MorosidadCasoRow[]>;

  findZonas(zonaIds: number[]): Promise<MorosidadZonaInfo[]>;
}

export const MOROSIDAD_REPORTE_QUERY_PORT = Symbol(
  'MOROSIDAD_REPORTE_QUERY_PORT',
);
