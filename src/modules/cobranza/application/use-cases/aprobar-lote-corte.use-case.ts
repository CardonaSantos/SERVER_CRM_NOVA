import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import {
  ZONA_FACTURACION,
  ZonaFacturacionFacadePort,
} from 'src/modules/zona-facturacion/public/zona-facturacion.facade.port';
import { TipoEventoLoteCorte } from '../../domain/enums/lote-corte.enum';
import {
  CobranzaLoteNoEncontradoError,
  CobranzaModoNoPermitidoError,
} from '../../domain/errors/cobranza.errors';
import {
  COBRANZA_QUERY,
  CobranzaQueryPort,
} from '../../domain/ports/cobranza-query.port';
import {
  LOTE_CORTE_REPOSITORY,
  LoteCorteRepositoryPort,
} from '../../domain/ports/lote-corte-repository.port';
import { zonaCorta } from '../../domain/policies/lote-ejecutable.policy';
import { LoteCorteDetalle } from '../../domain/read-models/lote-corte.read-model';
import {
  COBRANZA_EVENTOS,
  CobranzaEventosPort,
} from '../ports/cobranza-eventos.port';
import {
  REAUTENTICACION_OPERADOR_COBRANZA,
  ReautenticacionOperadorPort,
} from '../ports/reautenticacion-operador.port';

export type AprobarLoteCorteInput = {
  loteId: number;
  usuarioId: number;
  contrasenaActual: string;
};

/**
 * Autoriza el corte de un lote (C10), con la contraseña de quien aprueba. No
 * corta aquí: lo hace el siguiente repaso dentro de la ventana.
 */
@Injectable()
export class AprobarLoteCorteUseCase {
  constructor(
    @Inject(LOTE_CORTE_REPOSITORY)
    private readonly lotes: LoteCorteRepositoryPort,
    @Inject(REAUTENTICACION_OPERADOR_COBRANZA)
    private readonly reautenticacion: ReautenticacionOperadorPort,
    @Inject(ZONA_FACTURACION)
    private readonly zonas: ZonaFacturacionFacadePort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
    @Inject(COBRANZA_QUERY) private readonly consultas: CobranzaQueryPort,
    @Inject(COBRANZA_EVENTOS)
    private readonly eventos: CobranzaEventosPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  async execute(input: AprobarLoteCorteInput): Promise<LoteCorteDetalle> {
    await this.reautenticacion.confirmar(
      input.usuarioId,
      input.contrasenaActual,
    );

    const lote = await this.lotes.findById(input.loteId);
    if (!lote) throw new CobranzaLoteNoEncontradoError();

    const configuradas = await this.zonas.listarConfiguracionesCorte();
    const zona = configuradas.find((z) => z.zonaId === lote.facturacionZonaId);
    if (!zona || !zonaCorta(zona.modoCorte)) {
      throw new CobranzaModoNoPermitidoError();
    }

    const previo = lote.estado;
    const ahora = this.reloj.ahora();
    lote.aprobar(input.usuarioId, ahora);
    await this.unidad.ejecutar(async () => {
      await this.lotes.guardar(lote, previo);
      await this.lotes.registrarEvento({
        loteId: input.loteId,
        tipo: TipoEventoLoteCorte.APROBADO,
        usuarioId: input.usuarioId,
        fecha: ahora,
      });
    });
    this.eventos.loteCambiado({ loteId: input.loteId });

    const detalle = await this.consultas.findLote(input.loteId);
    if (!detalle) throw new CobranzaLoteNoEncontradoError();
    return detalle;
  }
}
