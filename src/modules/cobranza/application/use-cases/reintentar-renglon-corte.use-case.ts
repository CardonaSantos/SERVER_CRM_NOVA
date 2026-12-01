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
import {
  REAUTENTICACION_OPERADOR_COBRANZA,
  ReautenticacionOperadorPort,
} from '../ports/reautenticacion-operador.port';

export type ReintentarRenglonCorteInput = {
  loteId: number;
  renglonId: number;
  usuarioId: number;
  contrasenaActual: string;
};

const ADMITEN_REINTENTO: readonly EstadoLoteCorte[] = [
  EstadoLoteCorte.APROBADO,
  EstadoLoteCorte.EN_EJECUCION,
  EstadoLoteCorte.COMPLETADO_CON_PENDIENTES,
];

/**
 * Devuelve a la cola un cliente cuyo corte falló, aunque haya agotado los
 * intentos, con la contraseña de quien lo pide. Se corta en el siguiente
 * repaso dentro de la ventana.
 */
@Injectable()
export class ReintentarRenglonCorteUseCase {
  constructor(
    @Inject(LOTE_CORTE_REPOSITORY)
    private readonly lotes: LoteCorteRepositoryPort,
    @Inject(REAUTENTICACION_OPERADOR_COBRANZA)
    private readonly reautenticacion: ReautenticacionOperadorPort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
    @Inject(COBRANZA_QUERY) private readonly consultas: CobranzaQueryPort,
    @Inject(COBRANZA_EVENTOS)
    private readonly eventos: CobranzaEventosPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  async execute(input: ReintentarRenglonCorteInput): Promise<LoteCorteDetalle> {
    await this.reautenticacion.confirmar(
      input.usuarioId,
      input.contrasenaActual,
    );

    const lote = await this.lotes.findById(input.loteId);
    if (!lote) throw new CobranzaLoteNoEncontradoError();
    if (!ADMITEN_REINTENTO.includes(lote.estado)) {
      throw new CobranzaLoteEstadoInvalidoError(
        'El lote no admite reintentos.',
      );
    }
    const renglones = await this.lotes.renglones(input.loteId);
    const renglon = renglones.find((r) => r.id === input.renglonId);
    if (!renglon) throw new CobranzaRenglonNoEncontradoError();

    const previo = renglon.estado;
    const ahora = this.reloj.ahora();
    renglon.reintentar(ahora);
    await this.unidad.ejecutar(async () => {
      await this.lotes.guardarRenglon(renglon, previo);
      await this.lotes.registrarEvento({
        loteId: input.loteId,
        tipo: TipoEventoLoteCorte.RENGLON_REINTENTADO,
        usuarioId: input.usuarioId,
        renglonCorteId: input.renglonId,
        fecha: ahora,
      });
    });
    this.eventos.loteCambiado({ loteId: input.loteId });

    const detalle = await this.consultas.findLote(input.loteId);
    if (!detalle) throw new CobranzaLoteNoEncontradoError();
    return detalle;
  }
}
