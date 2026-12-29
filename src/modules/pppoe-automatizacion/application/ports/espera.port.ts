export const ESPERA = Symbol('ESPERA');

/** Pausa entre comprobaciones; en las pruebas no espera. */
export interface EsperaPort {
  esperar(milisegundos: number): Promise<void>;
}
