import { Injectable, Logger } from '@nestjs/common';

import {
  PppoeReactivacionesPort,
  ReactivacionPppoeConfirmada,
} from '../../public/pppoe-reactivaciones.port';

type Oyente = (evento: ReactivacionPppoeConfirmada) => void;

/** Reparte las reactivaciones confirmadas a quien se suscribió. Nunca lanza. */
@Injectable()
export class ReactivacionesPppoeService implements PppoeReactivacionesPort {
  private readonly logger = new Logger(ReactivacionesPppoeService.name);
  private readonly oyentes = new Set<Oyente>();

  suscribir(oyente: Oyente): () => void {
    this.oyentes.add(oyente);
    return () => this.oyentes.delete(oyente);
  }

  publicar(evento: ReactivacionPppoeConfirmada): void {
    for (const oyente of this.oyentes) {
      try {
        oyente(evento);
      } catch {
        this.logger.error(
          `Un oyente falló con la reactivación de la operación ${evento.operacionId}.`,
        );
      }
    }
  }
}
