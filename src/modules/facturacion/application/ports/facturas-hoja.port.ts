import { FacturaDeReporte } from '../../domain/read-models/factura.read-model';

export const FACTURAS_HOJA = Symbol('FACTURAS_HOJA');

/** Convierte las facturas en un libro de Excel. */
export interface FacturasHojaPort {
  generar(facturas: FacturaDeReporte[]): Promise<Buffer>;
}
