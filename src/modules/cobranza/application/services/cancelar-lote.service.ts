import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import { LoteCorteEntity } from '../../domain/entities/lote-corte.entity';
import { RenglonCorteEntity } from '../../domain/entities/renglon-corte.entity';
import { EstadoCasoMora } from '../../domain/enums/caso-mora.enum';
import {
  CodigoRenglonCorte,
  EstadoRenglonCorte,
  TipoEventoLoteCorte,
} from '../../domain/enums/lote-corte.enum';
import {
  CASO_MORA_REPOSITORY,
  CasoMoraRepositoryPort,
} from '../../domain/ports/caso-mora-repository.port';
import {
  LOTE_CORTE_REPOSITORY,
  LoteCorteRepositoryPort,
} from '../../domain/ports/lote-corte-repository.port';
import {
  COBRANZA_EVENTOS,
  CobranzaEventosPort,
} from '../ports/cobranza-eventos.port';

/** Sacar clientes de un lote: cada uno deja su caso abierto otra vez. */
@Injectable()
export class CancelarLoteService {
  constructor(
    @Inject(CASO_MORA_REPOSITORY)
    private readonly casos: CasoMoraRepositoryPort,
    @Inject(LOTE_CORTE_REPOSITORY)
    private readonly lotes: LoteCorteRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
    @Inject(COBRANZA_EVENTOS)
    private readonly eventos: CobranzaEventosPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  /** Cancela el lote y excluye lo que quedaba por cortar. */
  async cancelar(
    lote: LoteCorteEntity,
    usuarioId: number | null,
    motivo: string,
  ): Promise<void> {
    const ahora = this.reloj.ahora();
    const estadoLote = lote.estado;
    lote.cancelar({ usuarioId, motivo, fecha: ahora });
    const activos = (await this.lotes.renglones(lote.id!)).filter(
      (r) => r.activo,
    );

    const liberados = await this.unidad.ejecutar(async () => {
      await this.lotes.guardar(lote, estadoLote);
      const casos = [];
      for (const renglon of activos) {
        const caso = await this.excluir(renglon, usuarioId, motivo);
        if (caso) casos.push(caso);
      }
      await this.lotes.registrarEvento({
        loteId: lote.id!,
        tipo: TipoEventoLoteCorte.CANCELADO,
        usuarioId,
        detalle: { motivo, renglones: activos.length },
        fecha: ahora,
      });
      return casos;
    });

    for (const caso of liberados) this.eventos.casoCambiado(caso);
    this.eventos.loteCambiado({ loteId: lote.id! });
  }

  /**
   * Excluye un renglón y devuelve su caso a abierto. Se llama dentro de una
   * unidad de trabajo. Devuelve el caso liberado, si lo había.
   */
  async excluir(
    renglon: RenglonCorteEntity,
    usuarioId: number | null,
    motivo: string,
  ): Promise<{ casoId: number; clienteId: number } | null> {
    const ahora = this.reloj.ahora();
    const previo = renglon.estado;
    // Un corte abandonado en vuelo (lote que ya no se ejecutará).
    if (previo === EstadoRenglonCorte.EN_PROCESO && usuarioId === null) {
      renglon.fallido(CodigoRenglonCorte.REQUIERE_RECUPERACION, null, ahora);
    }
    renglon.excluir(usuarioId, motivo, ahora);
    await this.lotes.guardarRenglon(renglon, previo);

    const caso = await this.casos.findById(renglon.toPrimitives().casoMoraId);
    if (!caso || caso.estado !== EstadoCasoMora.EN_COLA) return null;
    caso.volverAAbierto(ahora);
    await this.casos.guardar(caso, EstadoCasoMora.EN_COLA);
    return { casoId: caso.id!, clienteId: caso.clienteId };
  }
}
