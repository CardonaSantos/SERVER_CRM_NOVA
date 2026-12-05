/** Confirma que quien opera es quien dice ser (contraseña o step-up vigente). */
export interface ReautenticacionOperadorPort {
  confirmar(usuarioId: number, contrasenaActual: string): Promise<void>;
}
