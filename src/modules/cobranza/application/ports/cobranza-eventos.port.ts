export const COBRANZA_EVENTOS = Symbol('COBRANZA_EVENTOS');

/** Avisos en vivo a la oficina. Nunca lanzan. */
export interface CobranzaEventosPort {
  casoCambiado(datos: { casoId: number; clienteId: number }): void;
  loteCambiado(datos: { loteId: number }): void;
}
