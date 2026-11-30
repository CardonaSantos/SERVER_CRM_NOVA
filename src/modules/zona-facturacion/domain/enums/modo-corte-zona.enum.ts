/**
 * Hasta dónde llega la cobranza automática en la zona (guía de cobranza C18).
 * Se sube un escalón a la vez; se baja directo a cualquiera.
 */
export enum ModoCorteZona {
  /** Nada: como antes de la cobranza. Toda zona empieza así. */
  DESACTIVADO = 'DESACTIVADO',
  /** Arma la lista de a quién cortaría, sin avisar ni cortar. */
  SOLO_LISTA = 'SOLO_LISTA',
  /** Avisa y arma el lote; corta solo lo que aprueba un administrador. */
  CON_APROBACION = 'CON_APROBACION',
  /** Avisa y corta solo al terminar la gracia, en horario. */
  AUTOMATICO = 'AUTOMATICO',
}
