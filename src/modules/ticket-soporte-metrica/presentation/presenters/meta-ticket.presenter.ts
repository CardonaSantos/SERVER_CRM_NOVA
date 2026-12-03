import {
  presentarPaginado,
  RespuestaPaginada,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { ContadoresMetaTicket } from '../../application/use-cases/contar-metas-ticket.use-case';
import { EstadoMetaTicket } from '../../domain/enums/estado-meta-ticket.enum';
import {
  MetaTicketConAvance,
  TecnicoMetrica,
} from '../../domain/read-models/meta-ticket.read-model';
import {
  ContadoresMetaTicketResponseDto,
  MetaTicketResponseDto,
  TecnicoMetricaResponseDto,
} from '../dto/meta-ticket-response.dto';

export class MetaTicketPresenter {
  static tecnico(t: TecnicoMetrica): TecnicoMetricaResponseDto {
    return {
      id: t.id,
      nombre: t.nombre,
      activo: t.activo,
      avatarUrl: t.avatarUrl,
    };
  }

  static item(m: MetaTicketConAvance): MetaTicketResponseDto {
    return {
      id: m.id,
      titulo: m.titulo,
      tecnico: MetaTicketPresenter.tecnico(m.tecnico),
      fechaInicio: m.fechaInicio,
      fechaFin: m.fechaFin,
      objetivo: m.objetivo,
      avance: m.avance,
      faltantes: m.faltantes,
      porcentaje: m.porcentaje,
      estado: m.estado,
      diasTotales: m.diasTotales,
      diasTranscurridos: m.diasTranscurridos,
      proyeccion: m.proyeccion,
      creadaEn: m.creadoEn.toISOString(),
      actualizadaEn: m.actualizadoEn.toISOString(),
    };
  }

  static contadores({
    porEstado,
    todas,
  }: ContadoresMetaTicket): ContadoresMetaTicketResponseDto {
    return {
      programadas: porEstado[EstadoMetaTicket.PROGRAMADA],
      enCurso: porEstado[EstadoMetaTicket.EN_CURSO],
      cumplidas: porEstado[EstadoMetaTicket.CUMPLIDA],
      noCumplidas: porEstado[EstadoMetaTicket.NO_CUMPLIDA],
      canceladas: porEstado[EstadoMetaTicket.CANCELADA],
      todas,
    };
  }

  static listado(
    resultado: ResultadoPaginado<MetaTicketConAvance>,
  ): RespuestaPaginada<MetaTicketResponseDto> {
    return presentarPaginado(resultado, (m) => MetaTicketPresenter.item(m));
  }
}
