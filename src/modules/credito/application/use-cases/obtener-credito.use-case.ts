import { Inject, Injectable } from '@nestjs/common';

import { CreditoNoEncontradoError } from '../../domain/errors/credito.errors';
import { resumirCredito } from '../../domain/policies/resumen-credito.policy';
import {
  CREDITO_QUERY,
  CreditoQueryPort,
} from '../../domain/ports/credito-query.port';
import { CreditoDetalle } from '../../domain/read-models/credito.read-model';

@Injectable()
export class ObtenerCreditoUseCase {
  constructor(
    @Inject(CREDITO_QUERY) private readonly consulta: CreditoQueryPort,
  ) {}

  async execute(id: number): Promise<CreditoDetalle> {
    const credito = await this.consulta.findById(id);
    if (!credito) throw new CreditoNoEncontradoError();
    return { ...credito, resumen: resumirCredito(credito.cuotas) };
  }
}
