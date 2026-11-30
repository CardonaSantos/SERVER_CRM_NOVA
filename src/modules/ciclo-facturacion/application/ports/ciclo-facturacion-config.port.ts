export const CICLO_FACTURACION_CONFIG = Symbol('CICLO_FACTURACION_CONFIG');

/** Plantillas de WhatsApp de los avisos de factura; null si falta. */
export type CicloFacturacionConfig = {
  plantillaAvisoGeneracion: string | null;
  plantillaRecordatorio: string | null;
  plantillaDiaPago: string | null;
};
