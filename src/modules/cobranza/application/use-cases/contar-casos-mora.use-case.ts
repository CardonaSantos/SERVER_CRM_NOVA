import { Inject, Injectable } from '@nestjs/common';
import {
  COBRANZA_QUERY,
  CobranzaQueryPort,
} from '../../domain/ports/cobranza-query.port';
import {
  ContadoresCasos,
  FiltrosContadoresCasos,
} from '../../domain/read-models/caso-mora.read-model';

/** Cuántos casos y cuánto vencido hay en cada estado. */
@Injectable()
export class ContarCasosMoraUseCase {
  constructor(
    @Inject(COBRANZA_QUERY) private readonly consultas: CobranzaQueryPort,
  ) {}

  execute(filtros: FiltrosContadoresCasos): Promise<ContadoresCasos> {
    return this.consultas.contarCasos(filtros);
  }
}
