import { Inject, Injectable } from '@nestjs/common';
import {
  COMUNICACION_QUERY,
  ComunicacionQueryPort,
} from '../../domain/ports/comunicacion-query.port';
import { EstadoComunicacionReadModel } from '../../domain/read-models/comunicacion.read-model';

/** En qué quedó una comunicación encolada; null si la clave no existe. */
@Injectable()
export class ObtenerEstadoComunicacionUseCase {
  constructor(
    @Inject(COMUNICACION_QUERY)
    private readonly comunicaciones: ComunicacionQueryPort,
  ) {}

  execute(input: {
    claveIdempotencia: string;
  }): Promise<EstadoComunicacionReadModel | null> {
    return this.comunicaciones.findEstadoPorClave(
      input.claveIdempotencia.trim(),
    );
  }
}
