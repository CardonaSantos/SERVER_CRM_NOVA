export const ESTADOS_CLIENTE_PPPOE = [
  'ACTIVO',
  'SUSPENDIDO',
  'EN_INSTALACION',
  'PENDIENTE_ACTIVO',
] as const;

export type EstadoClientePppoe = (typeof ESTADOS_CLIENTE_PPPOE)[number];

/**
 * Filtros del reporte de clientes y acceso PPPoE. Es una foto de hoy.
 */
export interface PppoeReporteFilters {
  /** Momento de la foto: de aquí sale cuánto lleva atascada una cuenta. */
  ahora: Date;

  zonaIds: number[];

  sectorIds: number[];

  /** Vacío: los cuatro estados. Solo afecta a la lista de clientes sin cuenta. */
  estadosCliente: EstadoClientePppoe[];
}
