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
        montoVencido: l.renglones.montoVencido,
      },
      creadoPorId: l.creadoPorId,
      creadoPor: l.creadoPor && {
        id: l.creadoPor.id,
        nombre: l.creadoPor.nombre,
      },
      aprobadoPorId: l.aprobadoPorId,
      aprobadoPor: l.aprobadoPor && {
        id: l.aprobadoPor.id,
        nombre: l.aprobadoPor.nombre,
      },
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
      ejecutadoPor: l.ejecutadoPor && {
        id: l.ejecutadoPor.id,
        nombre: l.ejecutadoPor.nombre,
      },
      canceladoPorId: l.canceladoPorId,
      canceladoPor: l.canceladoPor && {
        id: l.canceladoPor.id,
        nombre: l.canceladoPor.nombre,
      },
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
        excluidoPor: r.excluidoPor && {
          id: r.excluidoPor.id,
          nombre: r.excluidoPor.nombre,
        },
        excluidoEn: iso(r.excluidoEn),
        motivoExclusion: r.motivoExclusion,
      })),
      eventos: l.eventos.map((e) => ({
        id: e.id,
        tipo: e.tipo,
        renglonCorteId: e.renglonCorteId,
        usuarioId: e.usuarioId,
        usuario: e.usuario && { id: e.usuario.id, nombre: e.usuario.nombre },
        detalle: e.detalle,
        creadoEn: e.creadoEn.toISOString(),
      })),
    };
  }
}
