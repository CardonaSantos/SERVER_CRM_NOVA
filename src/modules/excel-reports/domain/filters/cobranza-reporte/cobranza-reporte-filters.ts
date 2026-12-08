import type { FacturacionReporteMetodoPago } from '../../enums/facturacion-report/facturacion-reporte-metodo-pago.enum';

import type { FacturacionReporteOrigenPago } from '../../enums/facturacion-report/facturacion-reporte-origen-pago.enum';

/**
 * Filtros del reporte de cobranza y cuadre de caja.
 *
 * El rango se aplica sobre PagoFacturaInternet.fechaPago y llega ya
 * resuelto en días de Guatemala: desde inclusivo, hasta exclusivo.
 */
export interface CobranzaReporteFilters {
  fechaPagoDesdeInclusivo: Date;

  fechaPagoHastaExclusivo: Date;

  metodosPago: FacturacionReporteMetodoPago[];

  origenesPago: FacturacionReporteOrigenPago[];

  cobradorIds: number[];

  rutaIds: number[];

  zonaIds: number[];
}
