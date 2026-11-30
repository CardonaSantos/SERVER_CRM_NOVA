export const PPPOE_REACTIVACIONES = Symbol('PPPOE_REACTIVACIONES');

/** El router confirmó que una cuenta suspendida volvió a tener servicio. */
export type ReactivacionPppoeConfirmada = {
  operacionId: number;
  empresaId: number;
  clienteId: number;
  cuentaPppoeId: number;
};

/**
 * Avisos en proceso de las reactivaciones confirmadas (guía de cobranza §5.6).
 * Así quien quiera reaccionar (el mensaje de reactivación) no hace que PPPoE
 * dependa de él.
 */
export interface PppoeReactivacionesPort {
  /**
   * Registra un oyente y devuelve cómo quitarlo. Se llama después de guardar
   * la operación EXITOSA; lo que lance el oyente no afecta a la operación.
   */
  suscribir(oyente: (evento: ReactivacionPppoeConfirmada) => void): () => void;
}
