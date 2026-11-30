import { Paginacion, ResultadoPaginado } from 'src/common/hexagonal/paginacion';
import {
  ComunicacionClienteFiltros,
  ComunicacionClienteItem,
  EstadoComunicacionReadModel,
} from '../read-models/comunicacion.read-model';

export const COMUNICACION_QUERY = Symbol('COMUNICACION_QUERY');

export interface ComunicacionQueryPort {
  findEstadoPorClave(
    claveIdempotencia: string,
  ): Promise<EstadoComunicacionReadModel | null>;

  /** Comunicaciones de un cliente, paginadas. */
  findDeCliente(
    clienteId: number,
    filtros: ComunicacionClienteFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<ComunicacionClienteItem>>;
}
