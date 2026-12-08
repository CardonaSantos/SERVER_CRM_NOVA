import type { FacturacionReporteMetodoPago } from '../../enums/facturacion-report/facturacion-reporte-metodo-pago.enum';

import type { FacturacionReporteOrigenPago } from '../../enums/facturacion-report/facturacion-reporte-origen-pago.enum';

import type { FacturaReporteRow } from '../facturacion-reporte/factura-reporte-row';

import type { PagoReporteRow } from '../facturacion-reporte/pago-reporte-row';

export interface CobranzaReporteMetadata {
  generadoEn: Date;

  fechaPagoDesdeInclusivo: Date;

  fechaPagoHastaExclusivo: Date;

  metodosPago: FacturacionReporteMetodoPago[];

  origenesPago: FacturacionReporteOrigenPago[];

  cobradorIds: number[];

  rutaIds: number[];

  zonaIds: number[];
}

/** Una línea de «por método» o «por origen». */
export interface CobranzaReporteParticipacion {
  clave: string;

  pagos: number;

  monto: number;

  /** Fracción 0–1 del total cobrado. */
  porcentaje: number;
}

export interface CobranzaReporteResumen {
  totalCobrado: number;

  cantidadPagos: number;

  clientesDistintos: number;

  facturasDistintas: number;

  promedioPorPago: number;

  /** Pagos que no tienen cobrador (oficina, transferencia, en línea). */
  pagosSinCobrador: number;

  montoSinCobrador: number;

  porMetodo: CobranzaReporteParticipacion[];

  porOrigen: CobranzaReporteParticipacion[];
}

/**
 * Cuadre de un cobrador en un día, con el monto de cada método.
 * `cobradorId: null` agrupa los pagos sin cobrador.
 */
export interface CobranzaReporteCuadreRow {
  /** Día de Guatemala, `YYYY-MM-DD`. */
  dia: string;

  cobradorId: number | null;

  cobradorNombre: string | null;

  pagos: number;

  efectivo: number;

  deposito: number;

  tarjeta: number;

  paypal: number;

  otros: number;

  total: number;
}

export interface CobranzaReporteCobradorRow {
  cobradorId: number | null;

  cobradorNombre: string | null;

  pagos: number;

  efectivo: number;

  deposito: number;

  tarjeta: number;

  paypal: number;

  otros: number;

  total: number;
}

export interface CobranzaReporteData {
  metadata: CobranzaReporteMetadata;

  resumen: CobranzaReporteResumen;

  /** Por cobrador, en todo el rango. */
  cobradores: CobranzaReporteCobradorRow[];

  /** Por día y cobrador. */
  cuadreDiario: CobranzaReporteCuadreRow[];

  pagos: PagoReporteRow[];

  /** Las facturas a las que pertenecen los pagos, con su saldo actual. */
  facturas: FacturaReporteRow[];
}
