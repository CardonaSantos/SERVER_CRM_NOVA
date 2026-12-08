import { Inject, Injectable } from '@nestjs/common';

import type { ProductividadReporteFilters } from '../../../domain/filters/productividad-reporte/productividad-reporte-filters';

import {
  PRODUCTIVIDAD_REPORTE_QUERY_PORT,
  ProductividadReporteQueryPort,
} from '../../../domain/ports/productividad-reportes/productividad-reporte-query.port';

import type { ProductividadReporteData } from '../../../domain/read-models/productividad-reporte/productividad-reporte-data';

import { ProductividadReporteDataBuilder } from '../../builders/productividad-reporte/productividad-reporte-data.builder';

@Injectable()
export class ObtenerReporteProductividadDataUseCase {
  constructor(
    @Inject(PRODUCTIVIDAD_REPORTE_QUERY_PORT)
    private readonly query: ProductividadReporteQueryPort,
  ) {}

  async execute(
    filters: ProductividadReporteFilters,
  ): Promise<ProductividadReporteData> {
    const [tecnicos, tickets, instalaciones, desinstalaciones, carga] =
      await Promise.all([
        this.query.findTecnicos(filters.tecnicoIds),

        this.query.findTrabajosTickets(filters),

        this.query.findTrabajosInstalaciones(filters),

        this.query.findTrabajosDesinstalaciones(filters),

        this.query.findCargaActual(filters.tecnicoIds),
      ]);

    const pedidos = new Set(filters.tecnicoIds);

    // Los tickets traen a todos sus participantes: el filtro se aplica aquí.
    const trabajos = [...tickets, ...instalaciones, ...desinstalaciones].filter(
      (trabajo) => pedidos.size === 0 || pedidos.has(trabajo.tecnicoId),
    );

    return ProductividadReporteDataBuilder.build({
      metadata: {
        generadoEn: new Date(),

        desdeInclusivo: filters.desdeInclusivo,

        hastaExclusivo: filters.hastaExclusivo,

        tecnicoIds: filters.tecnicoIds,
      },

      tecnicos,

      trabajos,

      carga,
    });
  }
}
