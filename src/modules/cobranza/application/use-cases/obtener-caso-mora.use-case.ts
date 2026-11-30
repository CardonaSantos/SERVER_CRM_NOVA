import { Inject, Injectable } from '@nestjs/common';
import { CobranzaCasoNoEncontradoError } from '../../domain/errors/cobranza.errors';
import {
  COBRANZA_QUERY,
  CobranzaQueryPort,
} from '../../domain/ports/cobranza-query.port';
import { CasoMoraDetalle } from '../../domain/read-models/caso-mora.read-model';

/** Un caso de mora con su cierre y los lotes en que estuvo. */
@Injectable()
export class ObtenerCasoMoraUseCase {
  constructor(
    @Inject(COBRANZA_QUERY) private readonly consultas: CobranzaQueryPort,
  ) {}

  async execute(casoId: number): Promise<CasoMoraDetalle> {
    const caso = await this.consultas.findCaso(casoId);
    if (!caso) throw new CobranzaCasoNoEncontradoError();
    return caso;
  }
}
