import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import {
  EstadoLoteCorte,
  TipoEventoLoteCorte,
} from '../../domain/enums/lote-corte.enum';
import {
  CobranzaLoteEstadoInvalidoError,
  CobranzaLoteNoEncontradoError,
  CobranzaRenglonNoEncontradoError,
} from '../../domain/errors/cobranza.errors';
import {
  COBRANZA_QUERY,
  CobranzaQueryPort,
} from '../../domain/ports/cobranza-query.port';
import {
  LOTE_CORTE_REPOSITORY,
  LoteCorteRepositoryPort,
} from '../../domain/ports/lote-corte-repository.port';
import { LoteCorteDetalle } from '../../domain/read-models/lote-corte.read-model';
import {
  COBRANZA_EVENTOS,
  CobranzaEventosPort,
} from '../ports/cobranza-eventos.port';
import { CancelarLoteService } from '../services/cancelar-lote.service';

export type ExcluirRenglonCorteInput = {
  loteId: number;
  renglonId: number;
  usuarioId: number;
  motivo: string;
};

/**
 * Saca a un cliente del lote antes de cortarlo (§3.7). Su caso vuelve a
 * abierto y reaparece en el lote del día siguiente.
 */
@Injectable()
export class ExcluirRenglonCorteUseCase {
  constructor(
    @Inject(LOTE_CORTE_REPOSITORY)
    private readonly lotes: LoteCorteRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
    @Inject(COBRANZA_QUERY) private readonly consultas: CobranzaQueryPort,
    @Inject(COBRANZA_EVENTOS)
    private readonly eventos: CobranzaEventosPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
    private readonly cancelacion: CancelarLoteService,
  ) {}

  async execute(input: ExcluirRenglonCorteInput): Promise<LoteCorteDetalle> {
    const lote = await this.lotes.findById(input.loteId);
    if (!lote) throw new CobranzaLoteNoEncontradoError();
    if (lote.estado === EstadoLoteCorte.CANCELADO) {
      throw new CobranzaLoteEstadoInvalidoError('El lote está cancelado.');
    }
    const renglones = await this.lotes.renglones(input.loteId);
    const renglon = renglones.find((r) => r.id === input.renglonId);
    if (!renglon) throw new CobranzaRenglonNoEncontradoError();

    const motivo = input.motivo.trim();
    const quedan = renglones.some((r) => r !== renglon && r.activo);
    const estadoLote = lote.estado;

    const caso = await this.unidad.ejecutar(async () => {
      const liberado = await this.cancelacion.excluir(
        renglon,
        input.usuarioId,
        motivo,
      );
      const ahora = this.reloj.ahora();
      await this.lotes.registrarEvento({
        loteId: input.loteId,
        tipo: TipoEventoLoteCorte.RENGLON_EXCLUIDO,
        usuarioId: input.usuarioId,
        renglonCorteId: input.renglonId,
        detalle: { motivo },
        fecha: ahora,
      });
      if (!quedan && estadoLote === EstadoLoteCorte.COMPLETADO_CON_PENDIENTES) {
        lote.terminarEjecucion(false, ahora);
        await this.lotes.guardar(lote, estadoLote);
      }
      return liberado;
    });
    if (caso) this.eventos.casoCambiado(caso);
    this.eventos.loteCambiado({ loteId: input.loteId });

    const detalle = await this.consultas.findLote(input.loteId);
    if (!detalle) throw new CobranzaLoteNoEncontradoError();
    return detalle;
  }
}
