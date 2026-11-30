import { Paginacion, ResultadoPaginado } from 'src/common/hexagonal/paginacion';
import {
  HistorialEstadoClienteFiltros,
  HistorialEstadoClienteItem,
} from '../read-models/cliente-historial.read-model';

export const CLIENTE_HISTORIAL_QUERY = Symbol('CLIENTE_HISTORIAL_QUERY');

export interface ClienteHistorialQueryPort {
  /** Historial de estados de un cliente (también si está eliminado). */
  findMany(
    clienteId: number,
    filtros: HistorialEstadoClienteFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<HistorialEstadoClienteItem>>;
}
