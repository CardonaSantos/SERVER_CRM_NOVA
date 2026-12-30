export const SESIONES_USUARIO = Symbol('SESIONES_USUARIO');

export type MotivoCierreSesiones = 'USUARIO_INACTIVO' | 'CONTRASENA_CAMBIADA';

export type SesionAbierta = {
  id: string;
  plataforma: 'WEB' | 'ANDROID';
  ip: string | null;
  userAgent: string | null;
  creadaEn: Date;
  ultimaActividadEn: Date;
  /** Cuándo se cierra sola si no se usa. */
  expiraInactividadEn: Date;
  /** La de quien consulta. */
  actual: boolean;
};

/** Sesiones de una cuenta. Cerrarlas también desconecta sus sockets. */
export interface SesionesUsuarioPort {
  /** Las vigentes, de la de actividad más reciente a la más antigua. */
  listarAbiertas(
    usuarioId: number,
    sesionActualId: string,
  ): Promise<SesionAbierta[]>;

  /**
   * Cierre pedido por una persona: si falla, lanza.
   * @returns false si esa sesión no es del usuario.
   */
  cerrarPorAdministrador(usuarioId: number, sesionId: string): Promise<boolean>;

  /** Igual, todas. @returns Cuántas cerró. */
  cerrarTodasPorAdministrador(usuarioId: number): Promise<number>;

  /** Efecto de otro cambio ya guardado: nunca lanza. @returns Cuántas cerró. */
  cerrarTodas(usuarioId: number, motivo: MotivoCierreSesiones): Promise<number>;

  /** Como `cerrarTodas`, menos `sesionId`. */
  cerrarOtras(
    usuarioId: number,
    sesionId: string,
    motivo: MotivoCierreSesiones,
  ): Promise<number>;
}
