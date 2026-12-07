import { Inject, Injectable } from '@nestjs/common';

import {
  normalizarPaginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';

import { resumirCredito } from '../../domain/policies/resumen-credito.policy';
import {
  CREDITO_QUERY,
  CreditoQueryPort,
} from '../../domain/ports/credito-query.port';
import {
  CreditoFiltros,
  CreditoListItem,
} from '../../domain/read-models/credito.read-model';

export type ListarCreditosInput = CreditoFiltros & {
  page?: number;
  limit?: number;
};

@Injectable()
export class ListarCreditosUseCase {
  constructor(
    @Inject(CREDITO_QUERY) private readonly consulta: CreditoQueryPort,
  ) {}

  async execute(
    input: ListarCreditosInput,
  ): Promise<ResultadoPaginado<CreditoListItem>> {
    const { page, limit, ...filtros } = input;
    const resultado = await this.consulta.findMany(
      filtros,
      normalizarPaginacion({ page, limit }),
    );

    return {
      ...resultado,
      items: resultado.items.map(({ cuotas, ...credito }) => ({
        ...credito,
        resumen: resumirCredito(cuotas),
      })),
    };
  }
}
