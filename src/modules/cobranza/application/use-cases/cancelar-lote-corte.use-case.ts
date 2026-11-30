import { Inject, Injectable } from '@nestjs/common';
import { CobranzaLoteNoEncontradoError } from '../../domain/errors/cobranza.errors';
import {
  COBRANZA_QUERY,
  CobranzaQueryPort,
} from '../../domain/ports/cobranza-query.port';
import {
  LOTE_CORTE_REPOSITORY,
  LoteCorteRepositoryPort,
} from '../../domain/ports/lote-corte-repository.port';
import { LoteCorteDetalle } from '../../domain/read-models/lote-corte.read-model';
import { CancelarLoteService } from '../services/cancelar-lote.service';

export type CancelarLoteCorteInput = {
  loteId: number;
  usuarioId: number;
  motivo: string;
};

/**
 * Cancela un lote que no se está ejecutando: nadie más de él se corta y sus
 * casos vuelven a abiertos.
 */
@Injectable()
export class CancelarLoteCorteUseCase {
  constructor(
    @Inject(LOTE_CORTE_REPOSITORY)
    private readonly lotes: LoteCorteRepositoryPort,
    @Inject(COBRANZA_QUERY) private readonly consultas: CobranzaQueryPort,
    private readonly cancelacion: CancelarLoteService,
  ) {}

  async execute(input: CancelarLoteCorteInput): Promise<LoteCorteDetalle> {
    const lote = await this.lotes.findById(input.loteId);
    if (!lote) throw new CobranzaLoteNoEncontradoError();

    await this.cancelacion.cancelar(lote, input.usuarioId, input.motivo.trim());

    const detalle = await this.consultas.findLote(input.loteId);
    if (!detalle) throw new CobranzaLoteNoEncontradoError();
    return detalle;
  }
}
