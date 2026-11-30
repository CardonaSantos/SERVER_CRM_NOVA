import { Inject, Injectable } from '@nestjs/common';
import {
  normalizarPaginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { ClienteNoEncontradoError } from '../../domain/errors/cliente.errors';
import {
  CLIENTE_HISTORIAL_QUERY,
  ClienteHistorialQueryPort,
} from '../../domain/ports/cliente-historial-query.port';
import {
  CLIENTE_REPOSITORY,
  ClienteRepositoryPort,
} from '../../domain/ports/cliente-repository.port';
import {
  HistorialEstadoClienteFiltros,
  HistorialEstadoClienteItem,
} from '../../domain/read-models/cliente-historial.read-model';

export type ListarHistorialEstadoClienteInput =
  HistorialEstadoClienteFiltros & {
    clienteId: number;
    page?: number;
    limit?: number;
  };

/**
 * Por qué cambió el estado del cliente, quién y cuándo (suspensiones con su
 * motivo, bajas, exclusiones del corte). Incluye a los eliminados.
 */
@Injectable()
export class ListarHistorialEstadoClienteUseCase {
  constructor(
    @Inject(CLIENTE_REPOSITORY)
    private readonly clientes: ClienteRepositoryPort,
    @Inject(CLIENTE_HISTORIAL_QUERY)
    private readonly historial: ClienteHistorialQueryPort,
  ) {}

  async execute(
    input: ListarHistorialEstadoClienteInput,
  ): Promise<ResultadoPaginado<HistorialEstadoClienteItem>> {
    if (!(await this.clientes.findById(input.clienteId))) {
      throw new ClienteNoEncontradoError();
    }

    const { clienteId, page, limit, ...filtros } = input;
    return this.historial.findMany(
      clienteId,
      filtros,
      normalizarPaginacion({ page, limit }),
    );
  }
}
