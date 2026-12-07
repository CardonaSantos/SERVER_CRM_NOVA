import { Inject, Injectable } from '@nestjs/common';

import {
  CREDITO_QUERY,
  CreditoQueryPort,
} from '../../domain/ports/credito-query.port';
import {
  ContadoresCredito,
  CreditoFiltros,
} from '../../domain/read-models/credito.read-model';

@Injectable()
export class ContarCreditosUseCase {
  constructor(
    @Inject(CREDITO_QUERY) private readonly consulta: CreditoQueryPort,
  ) {}

  /** Cuántos créditos hay por estado con la búsqueda y el cliente dados. */
  async execute(
    filtros: Omit<CreditoFiltros, 'estados' | 'sortDir'>,
  ): Promise<ContadoresCredito> {
    const porEstado = await this.consulta.contarPorEstado(filtros);
    const total = Object.values(porEstado).reduce((a, b) => a + b, 0);
    return { porEstado, total };
  }
}
