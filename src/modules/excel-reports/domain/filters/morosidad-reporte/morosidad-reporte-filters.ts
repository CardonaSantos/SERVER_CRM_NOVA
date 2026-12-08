import type { EstadoCobranzaCliente } from '../../enums/cliente-report/estado-cobranza-clientes.enum';

/**
 * Filtros del reporte de morosidad y corte.
 *
 * Es una foto de hoy: una factura está vencida si su fecha de pago esperada
 * es anterior a `fechaCorte` (las 00:00 de hoy en Guatemala), igual que la
 * cobranza automática.
 */
export interface MorosidadReporteFilters {
  fechaCorte: Date;

  zonaIds: number[];

  sectorIds: number[];

  estadosCobranza: EstadoCobranzaCliente[];

  /** Solo clientes cuya factura más antigua lleva al menos estos días. */
  diasAtrasoMinimo: number;
}
