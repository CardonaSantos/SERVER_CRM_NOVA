import { InteresTipo, OrigenCredito } from '../enums/credito.enum';
import { PlanCredito } from '../policies/plan-credito.policy';

export const CREDITO_REPOSITORY = Symbol('CREDITO_REPOSITORY');

export type NuevoCredito = {
  clienteId: number;
  plan: PlanCredito;
  /** `YYYY-MM-DD`; las fechas se guardan a las 00:00 de Guatemala. */
  fechaInicio: string;
  engancheFecha: string | null;
  interesMoraPorcentaje: number;
  interesTipo: InteresTipo;
  origenCredito: OrigenCredito;
  observaciones: string | null;
  creadoPorId: number;
};

export interface CreditoRepositoryPort {
  clienteExiste(clienteId: number): Promise<boolean>;
  /** Crea el crédito con todas sus cuotas y devuelve su id. */
  crear(nuevo: NuevoCredito): Promise<number>;
}
