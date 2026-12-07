import { Inject, Injectable } from '@nestjs/common';

import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';

import {
  FrecuenciaPago,
  InteresTipo,
  OrigenCredito,
} from '../../domain/enums/credito.enum';
import { CreditoClienteNoEncontradoError } from '../../domain/errors/credito.errors';
import { planificarCredito } from '../../domain/policies/plan-credito.policy';
import {
  CREDITO_REPOSITORY,
  CreditoRepositoryPort,
} from '../../domain/ports/credito-repository.port';

const aCentavos = (monto: number): number => Math.round(monto * 100);

export type CrearCreditoInput = {
  clienteId: number;
  montoCapital: number;
  engancheMonto?: number;
  engancheFecha?: string;
  interesPorcentaje?: number;
  interesMoraPorcentaje?: number;
  interesTipo?: InteresTipo;
  frecuencia: FrecuenciaPago;
  plazoCuotas?: number;
  fechaInicio: string;
  origenCredito?: OrigenCredito;
  observaciones?: string;
  cuotas?: {
    fechaVencimiento: string;
    montoCapital: number;
    montoInteres?: number;
  }[];
  usuarioId: number;
};

@Injectable()
export class CrearCreditoUseCase {
  constructor(
    @Inject(CREDITO_REPOSITORY)
    private readonly creditos: CreditoRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO) private readonly unidad: UnidadDeTrabajoPort,
  ) {}

  /** Devuelve el id del crédito creado; el controlador responde con su detalle. */
  async execute(input: CrearCreditoInput): Promise<number> {
    const plan = planificarCredito({
      montoCapitalCent: aCentavos(input.montoCapital),
      engancheCent: aCentavos(input.engancheMonto ?? 0),
      interesPorcentaje: input.interesPorcentaje ?? 0,
      frecuencia: input.frecuencia,
      plazoCuotas: input.plazoCuotas ?? null,
      fechaInicio: input.fechaInicio,
      cuotas:
        input.cuotas?.map((c) => ({
          fechaVencimiento: c.fechaVencimiento,
          capitalCent: aCentavos(c.montoCapital),
          interesCent: aCentavos(c.montoInteres ?? 0),
        })) ?? null,
    });

    return this.unidad.ejecutar(async () => {
      if (!(await this.creditos.clienteExiste(input.clienteId))) {
        throw new CreditoClienteNoEncontradoError();
      }
      return this.creditos.crear({
        clienteId: input.clienteId,
        plan,
        fechaInicio: input.fechaInicio,
        engancheFecha: input.engancheFecha ?? null,
        interesMoraPorcentaje: input.interesMoraPorcentaje ?? 0,
        interesTipo: input.interesTipo ?? InteresTipo.FIJO,
        origenCredito: input.origenCredito ?? OrigenCredito.USUARIO,
        observaciones: input.observaciones ?? null,
        creadoPorId: input.usuarioId,
      });
    });
  }
}
