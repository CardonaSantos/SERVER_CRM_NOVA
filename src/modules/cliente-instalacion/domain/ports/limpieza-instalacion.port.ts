export const LIMPIEZA_INSTALACION = Symbol('LIMPIEZA_INSTALACION');

/**
 * Qué pasó con la cuenta PPPoE que creó la instalación:
 * - LIBERADA: nunca llegó al router y se dio de baja en el sistema.
 * - EN_ROUTER: ya está (o puede estar) en el router; no se toca.
 * - NO_APLICA: la instalación no creó ninguna o ya estaba dada de baja.
 */
export type ResultadoLiberacionPppoe = 'LIBERADA' | 'EN_ROUTER' | 'NO_APLICA';

/** Lo que una instalación deja fuera de sí misma. Ningún método toca routers. */
export interface LimpiezaInstalacionPort {
  liberarPppoeSinProvisionar(params: {
    instalacionId: number;
    operadorId: number;
    fecha: Date;
  }): Promise<ResultadoLiberacionPppoe>;

  /**
   * Un cliente `EN_INSTALACION` sin otra instalación abierta pasa a
   * `PENDIENTE_ACTIVO`, con su historial. Cualquier otro estado se respeta.
   */
  devolverClienteSinInstalacion(params: {
    instalacionId: number;
    clienteId: number;
    operadorId: number;
    motivo: string;
  }): Promise<boolean>;

  /** Por qué no se puede eliminar; vacío si se puede. */
  bloqueosEliminacion(instalacionId: number): Promise<string[]>;

  /** Borra la instalación; el historial PPPoE queda, desligado de ella. */
  eliminar(instalacionId: number): Promise<void>;
}
