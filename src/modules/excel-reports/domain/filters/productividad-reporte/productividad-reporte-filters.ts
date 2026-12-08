/**
 * Filtros del reporte de productividad técnica.
 *
 * El rango llega ya resuelto en días de Guatemala: desde inclusivo, hasta
 * exclusivo. Cada trabajo cuenta el día en que se terminó.
 */
export interface ProductividadReporteFilters {
  desdeInclusivo: Date;

  hastaExclusivo: Date;

  /** Vacío: todos los técnicos. */
  tecnicoIds: number[];
}
