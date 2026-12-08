import { FacturaEntity } from '../entities/factura.entity';

export const FACTURA_REPOSITORY = Symbol('FACTURA_REPOSITORY');

export type EliminacionFactura = {
  factura: FacturaEntity;
  usuarioId: number;
  motivo: string;
  fecha: Date;
};

export interface FacturaRepositoryPort {
  /** La factura con sus pagos. */
  findById(id: number): Promise<FacturaEntity | null>;

  /** @throws FacturaDuplicadaError si el cliente ya tiene ese periodo. */
  create(entity: FacturaEntity): Promise<FacturaEntity>;

  /** Guarda monto, saldo, estado, fechas y detalle. */
  update(entity: FacturaEntity): Promise<void>;

  /** Borra la fila. Quien llama garantiza que no tiene pagos. */
  eliminar(id: number): Promise<void>;

  /** Deja en la bitácora la copia de una factura que se va a eliminar. */
  registrarEliminacion(eliminacion: EliminacionFactura): Promise<void>;

  /** Cuáles de esos periodos ya tiene el cliente, en cualquier zona. */
  periodosEmitidos(clienteId: number, periodos: string[]): Promise<string[]>;

  /** La factura del cliente para ese periodo, en cualquier zona. */
  delPeriodo(clienteId: number, periodo: string): Promise<FacturaEntity | null>;

  /** true si el cliente tiene pagada una factura de un periodo posterior. */
  tienePagadaPosterior(clienteId: number, periodo: string): Promise<boolean>;

  /**
   * El periodo más antiguo de una factura que el cliente todavía debe y que es
   * anterior a `periodo` (las anuladas no cuentan); `null` si no hay ninguna.
   */
  periodoAnteriorConDeuda(
    clienteId: number,
    periodo: string,
  ): Promise<string | null>;

  /** Facturas del cliente que todavía se deben. */
  contarPendientes(clienteId: number): Promise<number>;
}
