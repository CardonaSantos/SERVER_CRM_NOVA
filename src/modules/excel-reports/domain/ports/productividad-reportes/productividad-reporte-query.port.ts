import type { ProductividadReporteFilters } from '../../filters/productividad-reporte/productividad-reporte-filters';

import type {
  ProductividadCargaRow,
  ProductividadTecnicoInfo,
  ProductividadTrabajoRow,
} from '../../read-models/productividad-reporte/productividad-reporte-data';

export interface ProductividadReporteQueryPort {
  /** Técnicos activos (y los pedidos por id), para mostrar también a quien no trabajó. */
  findTecnicos(tecnicoIds: number[]): Promise<ProductividadTecnicoInfo[]>;

  /** Tickets RESUELTOS en el rango, una fila por técnico participante. */
  findTrabajosTickets(
    filters: ProductividadReporteFilters,
  ): Promise<ProductividadTrabajoRow[]>;

  /** Instalaciones COMPLETADAS en el rango, una fila por técnico. */
  findTrabajosInstalaciones(
    filters: ProductividadReporteFilters,
  ): Promise<ProductividadTrabajoRow[]>;

  /** Desinstalaciones COMPLETADAS en el rango, una fila por técnico. */
  findTrabajosDesinstalaciones(
    filters: ProductividadReporteFilters,
  ): Promise<ProductividadTrabajoRow[]>;

  /** Tickets sin resolver asignados hoy a cada técnico. */
  findCargaActual(tecnicoIds: number[]): Promise<ProductividadCargaRow[]>;
}

export const PRODUCTIVIDAD_REPORTE_QUERY_PORT = Symbol(
  'PRODUCTIVIDAD_REPORTE_QUERY_PORT',
);
