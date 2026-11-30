import { CodigoRenglonCorte } from '../enums/lote-corte.enum';

/**
 * Un acceso PPPoE vigente del cliente con su cuenta y el router de la
 * homologación del perfil (no `ClienteInternet.mikrotikRouterId`, §3.8).
 */
export type AccesoPppoeCorte = {
  accesoInternetId: number;
  accesoActivo: boolean;
  cuentaPppoeId: number | null;
  cuentaActiva: boolean;
  /** Una suspensión fallida deja la cuenta así. */
  cuentaEnError: boolean;
  cuentaSuspendida: boolean;
  mikrotikRouterId: number | null;
};

export type CuentaDeCorte =
  | { resultado: 'CORTABLE'; acceso: AccesoPppoeCorte }
  | {
      resultado: 'NO_APLICA';
      codigo: CodigoRenglonCorte;
      acceso: AccesoPppoeCorte | null;
    }
  | { resultado: 'SIN_CUENTA' };

/**
 * Qué se cortaría: el único acceso PPPoE activo con su cuenta activa. Con
 * más de uno activo, o con acceso o cuenta en otro estado, no se corta; sin
 * acceso PPPoE vigente solo se reporta (C12).
 */
export function resolverCuentaDeCorte(
  accesos: readonly AccesoPppoeCorte[],
): CuentaDeCorte {
  const activos = accesos.filter((a) => a.accesoActivo);

  if (activos.length > 1) {
    return {
      resultado: 'NO_APLICA',
      codigo: CodigoRenglonCorte.CUENTA_AMBIGUA,
      acceso: null,
    };
  }
  const [activo] = activos;
  if (activo?.cuentaPppoeId != null && activo.cuentaActiva) {
    return { resultado: 'CORTABLE', acceso: activo };
  }
  if (activo || accesos.length > 0) {
    return {
      resultado: 'NO_APLICA',
      codigo: CodigoRenglonCorte.CUENTA_NO_ACTIVA,
      acceso: activo ?? accesos[0],
    };
  }
  return { resultado: 'SIN_CUENTA' };
}
