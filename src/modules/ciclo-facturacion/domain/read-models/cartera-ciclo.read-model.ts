/** Cliente de la zona que se puede facturar hoy. */
export type ClienteDelCiclo = {
  clienteId: number;
  nombre: string;
  apellidos: string | null;
  /** El cliente acepta avisos de factura y recordatorios. */
  enviarRecordatorio: boolean;
};

/** La factura pendiente más reciente de un cliente que acepta avisos (58). */
export type FacturaPorRecordar = {
  clienteId: number;
  nombre: string;
  apellidos: string | null;
  facturaId: number;
  /** `YYYYMM`. */
  periodo: string;
  fechaPagoEsperada: Date | null;
};
