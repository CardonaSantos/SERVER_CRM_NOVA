import { Inject, Injectable } from '@nestjs/common';
import { EstadoInstalacionCliente } from '../../domain/enums/estado-instalacion-cliente.enum';
import {
  CLIENTE_INSTALACION_QUERY,
  ClienteInstalacionQueryPort,
} from '../../domain/ports/cliente-instalacion-query.port';
import {
  filtrosDeListado,
  FiltrosInstalacionesInput,
} from '../services/filtros-listado';

export type ContarClienteInstalacionesResult = {
  porEstado: Record<EstadoInstalacionCliente, number>;
  total: number;
};

/** Cuántas hay en cada estado con los demás filtros de la lista. */
@Injectable()
export class ContarClienteInstalacionesUseCase {
  constructor(
    @Inject(CLIENTE_INSTALACION_QUERY)
    private readonly consultas: ClienteInstalacionQueryPort,
  ) {}

  async execute(
    input: Omit<FiltrosInstalacionesInput, 'estado'>,
  ): Promise<ContarClienteInstalacionesResult> {
    const conteo = await this.consultas.contarPorEstado(
      filtrosDeListado(input),
    );
    const porEstado = {} as Record<EstadoInstalacionCliente, number>;
    let total = 0;

    for (const estado of Object.values(EstadoInstalacionCliente)) {
      porEstado[estado] = conteo[estado] ?? 0;
      total += porEstado[estado];
    }

    return { porEstado, total };
  }
}
