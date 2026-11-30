/** Cliente de la zona que se puede facturar hoy. */
export type ClienteDelCiclo = {
  clienteId: number;
  nombre: string;
  apellidos: string | null;
  /** El cliente acepta avisos de factura y recordatorios. */
  enviarRecordatorio: boolean;
};
