import {
  BadRequestException,
  Inject,
  Injectable,
} from '@nestjs/common';

import { CobranzaReporteFilters } from '../../../domain/filters/cobranza-reporte/cobranza-reporte-filters';

import {
  FACTURACION_REPORTE_QUERY_PORT,
  FacturacionReporteQueryPort,
} from '../../../domain/ports/facturacion-reportes/facturacion-reporte-query.port';

import { CobranzaReporteData } from '../../../domain/read-models/cobranza-reporte/cobranza-reporte-data';

import { CobranzaReporteDataBuilder } from '../../builders/cobranza-reporte/cobranza-reporte-data.builder';

/** Más pagos que esto no caben en un Excel útil: se pide acotar el rango. */
export const COBRANZA_REPORTE_MAX_PAGOS = 50000;

@Injectable()
export class ObtenerReporteCobranzaDataUseCase {
  constructor(
    @Inject(FACTURACION_REPORTE_QUERY_PORT)
    private readonly query: FacturacionReporteQueryPort,
  ) {}

  async execute(filters: CobranzaReporteFilters): Promise<CobranzaReporteData> {
    const pagos = await this.query.findPagosRegistrados({
      ...filters,

      clienteId: null,
    });

    if (pagos.length > COBRANZA_REPORTE_MAX_PAGOS) {
      throw new BadRequestException(
        `El rango trae ${pagos.length} pagos; acótalo a menos de ${COBRANZA_REPORTE_MAX_PAGOS}.`,
      );
    }

    const facturaIds = [...new Set(pagos.map((pago) => pago.facturaInternetId))];

    const facturas = await this.query.findFacturasPorIds(facturaIds);

    return CobranzaReporteDataBuilder.build({
      metadata: {
        generadoEn: new Date(),

        fechaPagoDesdeInclusivo: filters.fechaPagoDesdeInclusivo,

        fechaPagoHastaExclusivo: filters.fechaPagoHastaExclusivo,

        metodosPago: filters.metodosPago,

        origenesPago: filters.origenesPago,

        cobradorIds: filters.cobradorIds,

        rutaIds: filters.rutaIds,

        zonaIds: filters.zonaIds,
      },

      pagos,

      facturas,
    });
  }
}
