import { Inject, Injectable } from '@nestjs/common';
import {
  normalizarPaginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import {
  CLIENTE_INSTALACION_QUERY,
  ClienteInstalacionQueryPort,
} from '../../domain/ports/cliente-instalacion-query.port';
import { ClienteInstalacionListItem } from '../../domain/read-models/cliente-instalacion-listado.read-model';
import {
  filtrosDeListado,
  FiltrosInstalacionesInput,
} from '../services/filtros-listado';

export type ListarClienteInstalacionesInput = FiltrosInstalacionesInput & {
  page?: number;
  limit?: number;
};

@Injectable()
export class ListarClienteInstalacionesUseCase {
  constructor(
    @Inject(CLIENTE_INSTALACION_QUERY)
    private readonly consultas: ClienteInstalacionQueryPort,
  ) {}

  execute(
    input: ListarClienteInstalacionesInput,
  ): Promise<ResultadoPaginado<ClienteInstalacionListItem>> {
    return this.consultas.findMany(
      filtrosDeListado(input),
      normalizarPaginacion(input),
    );
  }
}
