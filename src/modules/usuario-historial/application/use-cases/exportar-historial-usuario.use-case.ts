import { Inject, Injectable } from '@nestjs/common';
import { TipoHistorial } from '../../domain/enums/tipo-historial.enum';
import {
  HistorialDemasiadoGrandeError,
  HistorialUsuarioNoEncontradoError,
} from '../../domain/errors/usuario-historial.errors';
import { asegurarFiltros } from '../../domain/policies/filtros-historial.policy';
import {
  HISTORIAL_QUERY,
  HistorialQueryPort,
} from '../../domain/ports/historial-query.port';
import { FiltrosHistorial } from '../../domain/read-models/historial.read-model';
import {
  HISTORIAL_HOJA,
  HistorialHojaPort,
} from '../ports/historial-hoja.port';

/** Un archivo con más filas deja de servir y carga de más al servidor. */
export const MAXIMO_FILAS_EXPORTADAS = 5000;

export type ExportarHistorialUsuarioInput = {
  tipo: TipoHistorial;
  filtros: FiltrosHistorial;
};

/** La misma lista, completa, en una hoja de cálculo. */
@Injectable()
export class ExportarHistorialUsuarioUseCase {
  constructor(
    @Inject(HISTORIAL_QUERY) private readonly consultas: HistorialQueryPort,
    @Inject(HISTORIAL_HOJA) private readonly hoja: HistorialHojaPort,
  ) {}

  async execute(input: ExportarHistorialUsuarioInput): Promise<Buffer> {
    asegurarFiltros(input.tipo, input.filtros);

    if (!(await this.consultas.existeUsuario(input.filtros.usuarioId))) {
      throw new HistorialUsuarioNoEncontradoError();
    }

    const { items, total } = await this.consultas.findMany(
      input.tipo,
      input.filtros,
      { page: 1, limit: MAXIMO_FILAS_EXPORTADAS },
    );
    if (total > MAXIMO_FILAS_EXPORTADAS) {
      throw new HistorialDemasiadoGrandeError(MAXIMO_FILAS_EXPORTADAS);
    }

    return this.hoja.generar(input.tipo, items);
  }
}
