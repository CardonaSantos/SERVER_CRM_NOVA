import { ContratoVista } from '../read-models/documento.read-model';

export const CONTRATO_REPOSITORY = Symbol('CONTRATO_REPOSITORY');

export interface ContratoRepositoryPort {
  creditoExiste(creditoId: number): Promise<boolean>;
  /** Bloquea la fila del crédito: dos contratos a la vez no se pisan. */
  bloquearCredito(creditoId: number): Promise<void>;
  findByCredito(creditoId: number): Promise<ContratoVista | null>;
  create(
    creditoId: number,
    contenido: string,
    version: string,
  ): Promise<ContratoVista>;
  /** `false` si no había contrato. */
  deleteByCredito(creditoId: number): Promise<boolean>;
}
