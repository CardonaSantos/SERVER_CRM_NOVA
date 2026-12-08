import { BadRequestException, Inject, Injectable } from '@nestjs/common';

import {
  fechaNegocioDe,
  inicioDiaNegocio,
} from 'src/common/reloj/fecha-negocio';

import type { MorosidadReporteFilters } from '../../../domain/filters/morosidad-reporte/morosidad-reporte-filters';

import {
  MOROSIDAD_REPORTE_QUERY_PORT,
  MorosidadReporteQueryPort,
} from '../../../domain/ports/morosidad-reportes/morosidad-reporte-query.port';

import type { MorosidadReporteData } from '../../../domain/read-models/morosidad-reporte/morosidad-reporte-data';

import { MorosidadReporteDataBuilder } from '../../builders/morosidad-reporte/morosidad-reporte-data.builder';

/** Más facturas que esto no caben en un Excel útil: se pide acotar por zona. */
export const MOROSIDAD_REPORTE_MAX_FACTURAS = 50000;

/** Las 00:00 de hoy en Guatemala: lo anterior a ese instante está vencido. */
export function fechaCorteDeHoy(ahora: Date = new Date()): Date {
  return inicioDiaNegocio(fechaNegocioDe(ahora));
}

@Injectable()
export class ObtenerReporteMorosidadDataUseCase {
  constructor(
    @Inject(MOROSIDAD_REPORTE_QUERY_PORT)
    private readonly query: MorosidadReporteQueryPort,
  ) {}

  async execute(filters: MorosidadReporteFilters): Promise<MorosidadReporteData> {
    const facturas = await this.query.findFacturasVencidas(filters);

    if (facturas.length > MOROSIDAD_REPORTE_MAX_FACTURAS) {
      throw new BadRequestException(
        `Hay ${facturas.length} facturas vencidas; acota por zona o sector (máximo ${MOROSIDAD_REPORTE_MAX_FACTURAS}).`,
      );
    }

    const clienteIds = [...new Set(facturas.map((f) => f.clienteId))];

    const [clientes, casos, zonas] = await Promise.all([
      this.query.findClientes(clienteIds),

      this.query.findCasosActivos(filters.zonaIds),

      this.query.findZonas(filters.zonaIds),
    ]);

    return MorosidadReporteDataBuilder.build({
      metadata: {
        generadoEn: new Date(),

        fechaCorte: filters.fechaCorte,

        zonaIds: filters.zonaIds,

        sectorIds: filters.sectorIds,

        estadosCobranza: filters.estadosCobranza,

        diasAtrasoMinimo: filters.diasAtrasoMinimo,
      },

      facturas,

      clientes,

      casos,

      zonas,
    });
  }
}
