import { Inject, Injectable } from '@nestjs/common';
import {
  normalizarPaginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import {
  CLIENTE_DESINSTALACION_QUERY,
  ClienteDesinstalacionQueryPort,
} from '../../domain/ports/cliente-desinstalacion-query.port';
import { ClienteDesinstalacionListadoItem } from '../../domain/read-models/cliente-desinstalacion.read-model';
import {
  filtrosDeListado,
  FiltrosDesinstalacionesInput,
} from '../services/filtros-listado';

export type ListarClienteDesinstalacionesInput =
  FiltrosDesinstalacionesInput & {
    page?: number;
    limit?: number;
  };

@Injectable()
export class ListarClienteDesinstalacionesUseCase {
  constructor(
    @Inject(CLIENTE_DESINSTALACION_QUERY)
    private readonly consultas: ClienteDesinstalacionQueryPort,
  ) {}

  execute(
    input: ListarClienteDesinstalacionesInput,
  ): Promise<ResultadoPaginado<ClienteDesinstalacionListadoItem>> {
    return this.consultas.findMany(
      filtrosDeListado(input),
      normalizarPaginacion(input),
    );
  }
}
