import type { PppoeReporteFilters } from '../../filters/pppoe-reporte/pppoe-reporte-filters';

import type { PppoeClienteRow } from '../../read-models/pppoe-reporte/pppoe-reporte-data';

export interface PppoeReporteQueryPort {
  /** Clientes vivos (no eliminados ni desinstalados) en los estados pedidos, con sus accesos y cuentas. */
  findClientesParaRevision(
    filters: PppoeReporteFilters,
  ): Promise<PppoeClienteRow[]>;

  /**
   * Clientes eliminados, desinstalados o suspendidos cuya cuenta PPPoE
   * sigue ACTIVA o EN_ACTIVACION: siguen navegando sin servicio vigente.
   */
  findClientesConCuentaActivaIndebida(
    filters: PppoeReporteFilters,
  ): Promise<PppoeClienteRow[]>;
}

export const PPPOE_REPORTE_QUERY_PORT = Symbol('PPPOE_REPORTE_QUERY_PORT');
