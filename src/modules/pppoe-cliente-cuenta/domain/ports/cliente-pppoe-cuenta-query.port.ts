import { Paginacion, ResultadoPaginado } from 'src/common/hexagonal/paginacion';

import { EstadoCuentaPppoe } from '../enums/estado-cuenta-pppoe.enum';
import { ClientePppoeCuentaDetalleReadModel } from '../read-models/cliente-pppoe-cuenta-detalle.read-model';
import {
  ClientePppoeCuentaFiltros,
  ClientePppoeCuentaListItem,
} from '../read-models/cliente-pppoe-cuenta-listado.read-model';

export const CLIENTE_PPPOE_CUENTA_QUERY = Symbol('CLIENTE_PPPOE_CUENTA_QUERY');

export interface ClientePppoeCuentaQueryPort {
  /** Más recientes primero; `total` cuadra con la página (misma transacción). */
  findMany(
    filtros: ClientePppoeCuentaFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<ClientePppoeCuentaListItem>>;

  /** Cuántas hay en cada estado; ignora el filtro de estado. */
  contarPorEstado(
    filtros: ClientePppoeCuentaFiltros,
  ): Promise<Partial<Record<EstadoCuentaPppoe, number>>>;

  findDetailById(
    cuentaPppoeId: number,
  ): Promise<ClientePppoeCuentaDetalleReadModel | null>;
}
