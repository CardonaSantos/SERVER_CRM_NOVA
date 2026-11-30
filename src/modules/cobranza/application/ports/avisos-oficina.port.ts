export const AVISOS_OFICINA = Symbol('AVISOS_OFICINA');

/** Avisos internos del CRM sobre el corte. Nunca lanzan. */
export interface AvisosOficinaPort {
  loteEjecutado(datos: {
    loteId: number;
    suspendidos: number;
    /** Quedaron fallidos o con el router sin respuesta. */
    conProblema: number;
  }): Promise<void>;

  /** Reconectado después de la generación del mes y sin su factura (C8). */
  reactivadoSinFactura(datos: {
    clienteId: number;
    periodo: string;
  }): Promise<void>;
}
