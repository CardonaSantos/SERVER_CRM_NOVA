import {
  presentarPaginado,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import {
  RegistroHistorial,
  ResumenHistorial,
} from '../../domain/read-models/historial.read-model';
import {
  RegistroHistorialResponseDto,
  ResumenHistorialResponseDto,
} from '../dto/historial-usuario-response.dto';

export class HistorialUsuarioPresenter {
  static item(r: RegistroHistorial): RegistroHistorialResponseDto {
    return {
      id: r.id,
      destinoId: r.destinoId,
      fecha: r.fecha.toISOString(),
      fechaFin: r.fechaFin?.toISOString() ?? null,
      referencia: r.referencia,
      detalle: r.detalle,
      cliente: r.cliente
        ? { id: r.cliente.id, nombre: r.cliente.nombre }
        : null,
      estado: r.estado,
      monto: r.monto,
      participacion: r.participacion,
    };
  }

  static listado(r: ResultadoPaginado<RegistroHistorial>) {
    return presentarPaginado(r, (item) => HistorialUsuarioPresenter.item(item));
  }

  static resumen(r: ResumenHistorial): ResumenHistorialResponseDto {
    return {
      ticketsResueltos: r.ticketsResueltos,
      ticketsPendientes: r.ticketsPendientes,
      ticketsCreados: r.ticketsCreados,
      pagos: {
        cantidad: r.pagos.cantidad,
        monto: Math.round(r.pagos.monto * 100) / 100,
      },
      facturasCreadas: r.facturasCreadas,
      instalaciones: r.instalaciones,
      desinstalaciones: r.desinstalaciones,
      rutas: r.rutas,
    };
  }
}
