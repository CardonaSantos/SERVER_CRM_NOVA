import {
  presentarPaginado,
  RespuestaPaginada,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { ExclusionCorteClienteResult } from '../../application/use-cases/excluir-cliente-corte.use-case';
import { HistorialEstadoClienteItem } from '../../domain/read-models/cliente-historial.read-model';
import {
  ExclusionCorteClienteResponseDto,
  HistorialEstadoClienteResponseDto,
} from '../dto/cliente-historial-response.dto';

export class ClienteHistorialPresenter {
  static item(
    h: HistorialEstadoClienteItem,
  ): HistorialEstadoClienteResponseDto {
    return {
      id: h.id,
      tipoCambio: h.tipoCambio,
      estadoAnterior: h.estadoAnterior,
      estadoNuevo: h.estadoNuevo,
      eliminadoAnterior: h.eliminadoAnterior,
      eliminadoNuevo: h.eliminadoNuevo,
      whatsappActivoAnterior: h.whatsappActivoAnterior,
      whatsappActivoNuevo: h.whatsappActivoNuevo,
      motivo: h.motivo,
      descripcion: h.descripcion,
      cambiadoPor: h.cambiadoPor && {
        id: h.cambiadoPor.id,
        nombre: h.cambiadoPor.nombre,
      },
      creadoEn: h.creadoEn.toISOString(),
    };
  }

  static listado(
    resultado: ResultadoPaginado<HistorialEstadoClienteItem>,
  ): RespuestaPaginada<HistorialEstadoClienteResponseDto> {
    return presentarPaginado(resultado, (h) =>
      ClienteHistorialPresenter.item(h),
    );
  }

  static exclusion(
    r: ExclusionCorteClienteResult,
  ): ExclusionCorteClienteResponseDto {
    return {
      clienteId: r.clienteId,
      excluido: r.excluido,
      motivo: r.motivo,
      excluidoPorId: r.excluidoPorId,
      excluidoEn: r.excluidoEn?.toISOString() ?? null,
    };
  }
}
