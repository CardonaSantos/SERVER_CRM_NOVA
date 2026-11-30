import {
  ClienteDelCiclo,
  FacturaPorRecordar,
} from '../read-models/cartera-ciclo.read-model';

export const CARTERA_CICLO_QUERY = Symbol('CARTERA_CICLO_QUERY');

/** Lecturas de clientes y empresa para el ciclo de facturación. */
export interface CarteraCicloQueryPort {
  /**
   * Clientes de la zona que se facturan: no eliminados ni desinstalados,
   * activos y con plan, por id. La facturación vuelve a comprobarlo al emitir.
   */
  clientesFacturables(zonaId: number): Promise<ClienteDelCiclo[]>;

  /**
   * De cada cliente facturable de la zona que acepta avisos, su factura
   * pendiente (pendiente, parcial o vencida) más reciente por periodo, de
   * cualquier zona. Por cliente ascendente.
   */
  facturasPorRecordar(zonaId: number): Promise<FacturaPorRecordar[]>;

  /** Nombre de la empresa para los avisos; null si no hay. */
  nombreEmpresa(): Promise<string | null>;
}
