import {
  presentarPaginado,
  RespuestaPaginada,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import {
  LoteCorteDetalle,
  LoteCorteListItem,
} from '../../domain/read-models/lote-corte.read-model';
import {
  LoteCorteDetalleResponseDto,
  LoteCorteResponseDto,
} from '../dto/lote-corte-response.dto';

const iso = (f: Date | null) => f?.toISOString() ?? null;

export class LoteCortePresenter {
  static item(l: LoteCorteListItem): LoteCorteResponseDto {
    return {
      id: l.id,
      zona: { id: l.zona.id, nombre: l.zona.nombre },
      fechaOperativa: l.fechaOperativa,
      origen: l.origen,
      modo: l.modo,
      estado: l.estado,
      renglones: {
        total: l.renglones.total,
        porEstado: { ...l.renglones.porEstado },
      },
      creadoPorId: l.creadoPorId,
      aprobadoPorId: l.aprobadoPorId,
      aprobadoEn: iso(l.aprobadoEn),
      ejecucionIniciadaEn: iso(l.ejecucionIniciadaEn),
      ejecucionTerminadaEn: iso(l.ejecucionTerminadaEn),
      canceladoEn: iso(l.canceladoEn),
      creadoEn: l.creadoEn.toISOString(),
    };
  }

  static listado(
    r: ResultadoPaginado<LoteCorteListItem>,
  ): RespuestaPaginada<LoteCorteResponseDto> {
    return presentarPaginado(r, LoteCortePresenter.item);
  }

  static detalle(l: LoteCorteDetalle): LoteCorteDetalleResponseDto {
    return {
      ...LoteCortePresenter.item(l),
      ejecutadoPorId: l.ejecutadoPorId,
      canceladoPorId: l.canceladoPorId,
      motivoCancelacion: l.motivoCancelacion,
      detalleRenglones: l.detalleRenglones.map((r) => ({
        id: r.id,
        casoMoraId: r.casoMoraId,
        cliente: { id: r.cliente.id, nombre: r.cliente.nombre },
        router: r.router && { id: r.router.id, nombre: r.router.nombre },
        cuentaPppoeId: r.cuentaPppoeId,
        estado: r.estado,
        facturasVencidas: r.facturasVencidas,
        montoVencido: r.montoVencido,
        sinAviso: r.sinAviso,
        intentos: r.intentos,
        pppoeOperacionId: r.pppoeOperacionId,
        errorCodigo: r.errorCodigo,
        errorMensaje: r.errorMensaje,
        excluidoPorId: r.excluidoPorId,
        excluidoEn: iso(r.excluidoEn),
        motivoExclusion: r.motivoExclusion,
      })),
      eventos: l.eventos.map((e) => ({
        id: e.id,
        tipo: e.tipo,
        renglonCorteId: e.renglonCorteId,
        usuarioId: e.usuarioId,
        detalle: e.detalle,
        creadoEn: e.creadoEn.toISOString(),
      })),
    };
  }
}
