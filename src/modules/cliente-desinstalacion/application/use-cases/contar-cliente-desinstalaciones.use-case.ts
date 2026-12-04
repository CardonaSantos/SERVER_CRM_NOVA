import { Inject, Injectable } from '@nestjs/common';
import { EstadoDesinstalacionCliente } from '../../domain/enums/estado-desinstalacion-cliente.enum';
import {
  CLIENTE_DESINSTALACION_QUERY,
  ClienteDesinstalacionQueryPort,
} from '../../domain/ports/cliente-desinstalacion-query.port';
import {
  filtrosDeListado,
  FiltrosDesinstalacionesInput,
} from '../services/filtros-listado';

export type ContarClienteDesinstalacionesResult = {
  porEstado: Record<EstadoDesinstalacionCliente, number>;
  total: number;
};

/** Cuántas hay en cada estado con los demás filtros de la lista. */
@Injectable()
export class ContarClienteDesinstalacionesUseCase {
  constructor(
    @Inject(CLIENTE_DESINSTALACION_QUERY)
    private readonly consultas: ClienteDesinstalacionQueryPort,
  ) {}

  async execute(
    input: Omit<FiltrosDesinstalacionesInput, 'estado'>,
  ): Promise<ContarClienteDesinstalacionesResult> {
    const conteo = await this.consultas.contarPorEstado(
      filtrosDeListado(input),
    );
    const porEstado = {} as Record<EstadoDesinstalacionCliente, number>;
    let total = 0;

    for (const estado of Object.values(EstadoDesinstalacionCliente)) {
      porEstado[estado] = conteo[estado] ?? 0;
      total += porEstado[estado];
    }

    return { porEstado, total };
  }
}
