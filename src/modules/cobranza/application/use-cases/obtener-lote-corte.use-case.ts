import { Inject, Injectable } from '@nestjs/common';
import { CobranzaLoteNoEncontradoError } from '../../domain/errors/cobranza.errors';
import {
  COBRANZA_QUERY,
  CobranzaQueryPort,
} from '../../domain/ports/cobranza-query.port';
import { LoteCorteDetalle } from '../../domain/read-models/lote-corte.read-model';

/** Un lote con sus renglones y su bitácora. */
@Injectable()
export class ObtenerLoteCorteUseCase {
  constructor(
    @Inject(COBRANZA_QUERY) private readonly consultas: CobranzaQueryPort,
  ) {}

  async execute(loteId: number): Promise<LoteCorteDetalle> {
    const lote = await this.consultas.findLote(loteId);
    if (!lote) throw new CobranzaLoteNoEncontradoError();
    return lote;
  }
}
