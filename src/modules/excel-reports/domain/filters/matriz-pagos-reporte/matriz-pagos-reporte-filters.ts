/**
 * Filtros de la matriz de pagos: un cliente por fila y un mes por columna.
 */
export interface MatrizPagosReporteFilters {
  /** Periodos `YYYYMM` ya resueltos, del más antiguo al más reciente. */
  periodos: string[];

  /** Las 00:00 de hoy en Guatemala: una factura sin pagar antes de ese día está vencida. */
  fechaCorte: Date;

  zonaIds: number[];

  sectorIds: number[];

  clienteIds: number[];

  /** Solo clientes con saldo pendiente en los meses pedidos. */
  soloConDeuda: boolean;
}
