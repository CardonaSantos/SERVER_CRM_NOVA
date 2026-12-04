import { Inject, Injectable } from '@nestjs/common';

import {
  ResultadoPaginado,
  normalizarPaginacion,
} from 'src/common/hexagonal/paginacion';
import { EstadoAccesoInternet } from 'src/modules/pppoe-acceso-internet/public/pppoe-acceso-internet.types';

import { EstadoCuentaPppoe } from '../../domain/enums/estado-cuenta-pppoe.enum';
import {
  CLIENTE_PPPOE_CUENTA_QUERY,
  ClientePppoeCuentaQueryPort,
} from '../../domain/ports/cliente-pppoe-cuenta-query.port';
import {
  ClientePppoeCuentaFiltros,
  ClientePppoeCuentaListItem,
  OrigenCuentaPppoe,
} from '../../domain/read-models/cliente-pppoe-cuenta-listado.read-model';

/** Por defecto la tabla de cuentas muestra 20 filas (contrato existente). */
const LIMITE_POR_DEFECTO = 20;

export type ListarCuentasPppoeInput = {
  page?: number;
  limit?: number;
  search?: string;
  clienteId?: number;
  servicioInternetId?: number;
  mikrotikRouterId?: number;
  perfilHomologacionId?: number;
  estadoCuenta?: EstadoCuentaPppoe;
  estadoAcceso?: EstadoAccesoInternet;
  origen?: OrigenCuentaPppoe;
};

export type ContadoresCuentasPppoe = {
  porEstado: Record<EstadoCuentaPppoe, number>;
  total: number;
};

/** Los filtros comunes de la lista y sus contadores. */
function filtrosDe(input: ListarCuentasPppoeInput): ClientePppoeCuentaFiltros {
  return {
    search: input.search?.trim() || null,
    clienteId: input.clienteId ?? null,
    servicioInternetId: input.servicioInternetId ?? null,
    mikrotikRouterId: input.mikrotikRouterId ?? null,
    perfilHomologacionId: input.perfilHomologacionId ?? null,
    estadoCuenta: input.estadoCuenta ?? null,
    estadoAcceso: input.estadoAcceso ?? null,
    origen: input.origen ?? null,
  };
}

@Injectable()
export class ListarCuentasPppoeUseCase {
  constructor(
    @Inject(CLIENTE_PPPOE_CUENTA_QUERY)
    private readonly consulta: ClientePppoeCuentaQueryPort,
  ) {}

  execute(
    input: ListarCuentasPppoeInput,
  ): Promise<ResultadoPaginado<ClientePppoeCuentaListItem>> {
    return this.consulta.findMany(
      filtrosDe(input),
      normalizarPaginacion(input, { limitePorDefecto: LIMITE_POR_DEFECTO }),
    );
  }

  /** Cuántas hay en cada estado con los demás filtros de la lista. */
  async contar(
    input: Omit<ListarCuentasPppoeInput, 'page' | 'limit' | 'estadoCuenta'>,
  ): Promise<ContadoresCuentasPppoe> {
    const conteo = await this.consulta.contarPorEstado(filtrosDe(input));
    const porEstado = {} as Record<EstadoCuentaPppoe, number>;
    let total = 0;

    for (const estado of Object.values(EstadoCuentaPppoe)) {
      porEstado[estado] = conteo[estado] ?? 0;
      total += porEstado[estado];
    }

    return { porEstado, total };
  }
}
