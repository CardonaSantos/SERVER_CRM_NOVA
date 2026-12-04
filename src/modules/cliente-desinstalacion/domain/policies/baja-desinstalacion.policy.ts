export type EstadoDeBaja = {
  /** El servicio ya se cortó: cuenta PPPoE eliminada o, sin cuenta, acceso en BAJA. */
  confirmada: boolean;
  /** Hay una cuenta PPPoE que todavía existe: no se puede dar por terminada. */
  cuentaSinEliminar: boolean;
};

export function estadoDeBaja(
  estadoAcceso: string | null | undefined,
  estadoCuenta: string | null | undefined,
): EstadoDeBaja {
  if (estadoCuenta) {
    const eliminada = estadoCuenta === 'ELIMINADA';
    return { confirmada: eliminada, cuentaSinEliminar: !eliminada };
  }

  return { confirmada: estadoAcceso === 'BAJA', cuentaSinEliminar: false };
}
