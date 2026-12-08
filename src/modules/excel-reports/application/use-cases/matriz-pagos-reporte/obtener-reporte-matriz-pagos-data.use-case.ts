import { BadRequestException, Inject, Injectable } from '@nestjs/common';

import type { MatrizPagosReporteFilters } from '../../../domain/filters/matriz-pagos-reporte/matriz-pagos-reporte-filters';

import {
  MATRIZ_PAGOS_REPORTE_QUERY_PORT,
  MatrizPagosReporteQueryPort,
} from '../../../domain/ports/matriz-pagos-reportes/matriz-pagos-reporte-query.port';

import type { MatrizPagosReporteData } from '../../../domain/read-models/matriz-pagos-reporte/matriz-pagos-reporte-data';

import { MatrizPagosReporteDataBuilder } from '../../builders/matriz-pagos-reporte/matriz-pagos-reporte-data.builder';

/** Más facturas que esto no caben en un Excel útil: se pide acotar por zona, sector o meses. */
export const MATRIZ_PAGOS_MAX_FACTURAS = 60000;

@Injectable()
export class ObtenerReporteMatrizPagosDataUseCase {
  constructor(
    @Inject(MATRIZ_PAGOS_REPORTE_QUERY_PORT)
    private readonly query: MatrizPagosReporteQueryPort,
  ) {}

  async execute(
    filters: MatrizPagosReporteFilters,
  ): Promise<MatrizPagosReporteData> {
    const facturas = await this.query.findFacturas(filters);

    if (facturas.length > MATRIZ_PAGOS_MAX_FACTURAS) {
      throw new BadRequestException(
        `El reporte trae ${facturas.length} facturas; acota por zona, sector o meses (máximo ${MATRIZ_PAGOS_MAX_FACTURAS}).`,
      );
    }

    const clientes = await this.query.findClientes([
      ...new Set(facturas.map((factura) => factura.clienteId)),
    ]);

    return MatrizPagosReporteDataBuilder.build({
      metadata: {
        generadoEn: new Date(),

        periodos: filters.periodos,

        zonaIds: filters.zonaIds,

        sectorIds: filters.sectorIds,

        clienteIds: filters.clienteIds,

        soloConDeuda: filters.soloConDeuda,
      },

      fechaCorte: filters.fechaCorte,

      facturas,

      clientes,
    });
  }
}
