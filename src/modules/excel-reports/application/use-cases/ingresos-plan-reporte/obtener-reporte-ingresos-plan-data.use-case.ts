import { Inject, Injectable } from '@nestjs/common';

import type { IngresosPlanReporteFilters } from '../../../domain/filters/ingresos-plan-reporte/ingresos-plan-reporte-filters';

import {
  INGRESOS_PLAN_REPORTE_QUERY_PORT,
  IngresosPlanReporteQueryPort,
} from '../../../domain/ports/ingresos-plan-reportes/ingresos-plan-reporte-query.port';

import type { IngresosPlanReporteData } from '../../../domain/read-models/ingresos-plan-reporte/ingresos-plan-reporte-data';

import { IngresosPlanReporteDataBuilder } from '../../builders/ingresos-plan-reporte/ingresos-plan-reporte-data.builder';

@Injectable()
export class ObtenerReporteIngresosPlanDataUseCase {
  constructor(
    @Inject(INGRESOS_PLAN_REPORTE_QUERY_PORT)
    private readonly query: IngresosPlanReporteQueryPort,
  ) {}

  async execute(
    filters: IngresosPlanReporteFilters,
  ): Promise<IngresosPlanReporteData> {
    const [planes, clientes, facturacion] = await Promise.all([
      this.query.findPlanes(filters.planIds),

      this.query.findClientes(filters),

      this.query.findFacturacionPorPlan(filters),
    ]);

    return IngresosPlanReporteDataBuilder.build({
      metadata: {
        generadoEn: new Date(),

        periodos: filters.periodos,

        planIds: filters.planIds,

        zonaIds: filters.zonaIds,
      },

      planes,

      clientes,

      facturacion,
    });
  }
}
