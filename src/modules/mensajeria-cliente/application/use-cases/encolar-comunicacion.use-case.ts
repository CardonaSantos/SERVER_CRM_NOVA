import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import { ComunicacionEntity } from '../../domain/entities/comunicacion.entity';
import { ComunicacionClaveEnUsoError } from '../../domain/errors/mensajeria-cliente.errors';
import {
  COMUNICACION_REPOSITORY,
  ComunicacionRepositoryPort,
} from '../../domain/ports/comunicacion-repository.port';
import { EncolarComunicacionProps } from '../../domain/props/comunicacion.props';

export type EncolarComunicacionInput = EncolarComunicacionProps;

export type EncolarComunicacionResult = {
  comunicacionId: number;
  /** false si ya estaba registrada con esa clave. */
  creada: boolean;
};

/**
 * Registra una comunicación en la cola; sale en el siguiente despacho dentro
 * de la ventana. Repetir la misma clave no crea otra: es seguro reintentar.
 */
@Injectable()
export class EncolarComunicacionUseCase {
  constructor(
    @Inject(COMUNICACION_REPOSITORY)
    private readonly comunicaciones: ComunicacionRepositoryPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  async execute(
    input: EncolarComunicacionInput,
  ): Promise<EncolarComunicacionResult> {
    const comunicacion = ComunicacionEntity.encolar(input, this.reloj.ahora());
    const guardada = await this.comunicaciones.encolar(comunicacion);

    if (
      guardada.clienteId !== comunicacion.clienteId ||
      guardada.tipo !== comunicacion.tipo
    ) {
      throw new ComunicacionClaveEnUsoError();
    }
    return { comunicacionId: guardada.id, creada: guardada.creada };
  }
}
