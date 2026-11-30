import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import { limiteAbandonoEnvio } from '../../domain/policies/comunicacion.policy';
import {
  COMUNICACION_REPOSITORY,
  ComunicacionRepositoryPort,
} from '../../domain/ports/comunicacion-repository.port';
import {
  MENSAJERIA_CONFIG,
  MensajeriaConfig,
} from '../ports/mensajeria-config.port';

/**
 * Si vale la pena despachar: el envío automático está encendido y hay algo
 * listo o abandonado. Así un repaso sin trabajo no deja filas en el registro.
 */
@Injectable()
export class HayComunicacionesPorDespacharUseCase {
  constructor(
    @Inject(COMUNICACION_REPOSITORY)
    private readonly comunicaciones: ComunicacionRepositoryPort,
    @Inject(MENSAJERIA_CONFIG) private readonly config: MensajeriaConfig,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  async execute(): Promise<boolean> {
    if (!this.config.envioAutomaticoActivo) return false;
    const ahora = this.reloj.ahora();
    return this.comunicaciones.hayPorDespachar(
      ahora,
      limiteAbandonoEnvio(ahora),
    );
  }
}
