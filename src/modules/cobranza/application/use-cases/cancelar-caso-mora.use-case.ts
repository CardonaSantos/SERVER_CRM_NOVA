import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import { MotivoCierreCasoMora } from '../../domain/enums/caso-mora.enum';
import { CobranzaCasoNoEncontradoError } from '../../domain/errors/cobranza.errors';
import {
  CASO_MORA_REPOSITORY,
  CasoMoraRepositoryPort,
} from '../../domain/ports/caso-mora-repository.port';
import {
  COBRANZA_QUERY,
  CobranzaQueryPort,
} from '../../domain/ports/cobranza-query.port';
import { CasoMoraDetalle } from '../../domain/read-models/caso-mora.read-model';
import {
  COBRANZA_EVENTOS,
  CobranzaEventosPort,
} from '../ports/cobranza-eventos.port';

export type CancelarCasoMoraInput = {
  casoId: number;
  usuarioId: number;
  motivo: string;
};

/**
 * Cancela un caso abierto con motivo (§3.7). Si el cliente sigue moroso, la
 * evaluación siguiente abre uno nuevo con aviso y gracia completos. Un caso
 * que ya está en un lote real se saca desde el lote.
 */
@Injectable()
export class CancelarCasoMoraUseCase {
  constructor(
    @Inject(CASO_MORA_REPOSITORY)
    private readonly casos: CasoMoraRepositoryPort,
    @Inject(COBRANZA_QUERY) private readonly consultas: CobranzaQueryPort,
    @Inject(COBRANZA_EVENTOS)
    private readonly eventos: CobranzaEventosPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  async execute(input: CancelarCasoMoraInput): Promise<CasoMoraDetalle> {
    const caso = await this.casos.findById(input.casoId);
    if (!caso) throw new CobranzaCasoNoEncontradoError();

    const estado = caso.estado;
    caso.cerrar({
      motivo: MotivoCierreCasoMora.CANCELADO_MANUAL,
      fecha: this.reloj.ahora(),
      usuarioId: input.usuarioId,
      comentario: input.motivo,
    });
    await this.casos.guardar(caso, estado);
    this.eventos.casoCambiado({
      casoId: input.casoId,
      clienteId: caso.clienteId,
    });

    const detalle = await this.consultas.findCaso(input.casoId);
    if (!detalle) throw new CobranzaCasoNoEncontradoError();
    return detalle;
  }
}
