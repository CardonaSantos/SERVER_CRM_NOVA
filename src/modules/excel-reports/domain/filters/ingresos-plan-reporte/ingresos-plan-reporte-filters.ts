/**
 * Filtros del reporte de ingresos por plan.
 *
 * La cartera (clientes e ingreso esperado) es una foto de hoy; lo facturado
 * y lo cobrado salen de las facturas de los `periodos` pedidos.
 */
export interface IngresosPlanReporteFilters {
  /** Periodos `YYYYMM` ya resueltos, del más antiguo al más reciente. */
  periodos: string[];

  /** Vacío: todos los planes. */
  planIds: number[];

  /** Vacío: todas las zonas de facturación. */
  zonaIds: number[];
}
