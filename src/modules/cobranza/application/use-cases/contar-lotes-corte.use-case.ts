import { Inject, Injectable } from '@nestjs/common';
import {
  COBRANZA_QUERY,
  CobranzaQueryPort,
} from '../../domain/ports/cobranza-query.port';
import {
  ContadoresLotes,
  FiltrosContadoresLotes,
} from '../../domain/read-models/lote-corte.read-model';
import { COBRANZA_CONFIG, CobranzaConfig } from '../ports/cobranza-config.port';

export type ContarLotesCorteResult = ContadoresLotes & {
  /** Sin él ningún router se toca, aunque un lote esté aprobado. */
  corteActivo: boolean;
};

@Injectable()
export class ContarLotesCorteUseCase {
  constructor(
    @Inject(COBRANZA_QUERY) private readonly consultas: CobranzaQueryPort,
    @Inject(COBRANZA_CONFIG) private readonly config: CobranzaConfig,
  ) {}

  async execute(
    filtros: FiltrosContadoresLotes,
  ): Promise<ContarLotesCorteResult> {
    return {
      ...(await this.consultas.contarLotes(filtros)),
      corteActivo: this.config.corteActivo,
    };
  }
}
