import { Injectable } from '@nestjs/common';

import { EsperaPort } from '../../application/ports/espera.port';

@Injectable()
export class EsperaTemporizadorAdapter implements EsperaPort {
  esperar(milisegundos: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, milisegundos));
  }
}
