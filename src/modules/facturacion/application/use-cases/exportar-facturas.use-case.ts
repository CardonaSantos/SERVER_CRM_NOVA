import { Inject, Injectable } from '@nestjs/common';
import { ReporteFacturasMuyGrandeError } from '../../domain/errors/facturacion.errors';
import {
  FACTURA_QUERY,
  FacturaQueryPort,
} from '../../domain/ports/factura-query.port';
import { FacturaFiltros } from '../../domain/read-models/factura.read-model';
import { FACTURAS_HOJA, FacturasHojaPort } from '../ports/facturas-hoja.port';

export const MAXIMO_FACTURAS_REPORTE = 10_000;

/** Las facturas de la lista, con sus mismos filtros, y sus pagos. */
@Injectable()
export class ExportarFacturasUseCase {
  constructor(
    @Inject(FACTURA_QUERY) private readonly consulta: FacturaQueryPort,
    @Inject(FACTURAS_HOJA) private readonly hoja: FacturasHojaPort,
  ) {}

  async execute(filtros: FacturaFiltros): Promise<Buffer> {
    const total = await this.consulta.contar(filtros);
    if (total > MAXIMO_FACTURAS_REPORTE) {
      throw new ReporteFacturasMuyGrandeError(total, MAXIMO_FACTURAS_REPORTE);
    }

    return this.hoja.generar(await this.consulta.findReporte(filtros));
  }
}
