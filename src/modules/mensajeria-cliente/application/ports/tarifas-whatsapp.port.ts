export const TARIFAS_WHATSAPP = Symbol('TARIFAS_WHATSAPP');

/** Precio aproximado en dólares de un mensaje; null si no está configurado. */
export type TarifasWhatsapp = {
  marketing: number | null;
  servicio: number | null;
};
