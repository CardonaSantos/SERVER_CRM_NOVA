import type { IngresosPlanReporteFilters } from '../../filters/ingresos-plan-reporte/ingresos-plan-reporte-filters';

import type {
  IngresosPlanClienteRow,
  IngresosPlanFacturacionRow,
  IngresosPlanInfo,
} from '../../read-models/ingresos-plan-reporte/ingresos-plan-reporte-data';

export interface IngresosPlanReporteQueryPort {
  findPlanes(planIds: number[]): Promise<IngresosPlanInfo[]>;

  /** Clientes activos o suspendidos que cumplen los filtros de plan y zona. */
  findClientes(
    filters: IngresosPlanReporteFilters,
  ): Promise<IngresosPlanClienteRow[]>;

  /** Facturas (sin anuladas) de los periodos, agrupadas por plan actual del cliente. */
  findFacturacionPorPlan(
    filters: IngresosPlanReporteFilters,
  ): Promise<IngresosPlanFacturacionRow[]>;
}

export const INGRESOS_PLAN_REPORTE_QUERY_PORT = Symbol(
  'INGRESOS_PLAN_REPORTE_QUERY_PORT',
);
