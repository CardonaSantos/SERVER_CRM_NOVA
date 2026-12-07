import { PagoDeFactura } from '../read-models/credito.read-model';

export const CALIFICACION_QUERY = Symbol('CALIFICACION_QUERY');

export interface CalificacionQueryPort {
  /**
   * Una entrada por factura del cliente que tenga algún pago, de la más
   * antigua a la más reciente por vencimiento. `null` si el cliente no existe.
   */
  pagosPorFactura(clienteId: number): Promise<PagoDeFactura[] | null>;
}
