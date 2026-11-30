import { EstadoComunicacionReadModel } from '../read-models/comunicacion.read-model';

export const COMUNICACION_QUERY = Symbol('COMUNICACION_QUERY');

export interface ComunicacionQueryPort {
  findEstadoPorClave(
    claveIdempotencia: string,
  ): Promise<EstadoComunicacionReadModel | null>;
}
