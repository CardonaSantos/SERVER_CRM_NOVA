import { Inject, Injectable } from '@nestjs/common';
import {
  normalizarPaginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { TipoHistorial } from '../../domain/enums/tipo-historial.enum';
import { HistorialUsuarioNoEncontradoError } from '../../domain/errors/usuario-historial.errors';
import { asegurarFiltros } from '../../domain/policies/filtros-historial.policy';
import {
  HISTORIAL_QUERY,
  HistorialQueryPort,
} from '../../domain/ports/historial-query.port';
import {
  FiltrosHistorial,
  RegistroHistorial,
} from '../../domain/read-models/historial.read-model';

export type ListarHistorialUsuarioInput = {
  tipo: TipoHistorial;
  filtros: FiltrosHistorial;
  page?: number;
  limit?: number;
};

/** Los registros de un tipo en los que el usuario tuvo que ver. */
@Injectable()
export class ListarHistorialUsuarioUseCase {
  constructor(
    @Inject(HISTORIAL_QUERY) private readonly consultas: HistorialQueryPort,
  ) {}

  async execute(
    input: ListarHistorialUsuarioInput,
  ): Promise<ResultadoPaginado<RegistroHistorial>> {
    asegurarFiltros(input.tipo, input.filtros);

    if (!(await this.consultas.existeUsuario(input.filtros.usuarioId))) {
      throw new HistorialUsuarioNoEncontradoError();
    }

    return this.consultas.findMany(
      input.tipo,
      input.filtros,
      normalizarPaginacion(input),
    );
  }
}
