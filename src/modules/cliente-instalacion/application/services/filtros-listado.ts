import { ClienteInstalacionFiltros } from '../../domain/read-models/cliente-instalacion-listado.read-model';
import { EstadoInstalacionCliente } from '../../domain/enums/estado-instalacion-cliente.enum';
import { TipoInstalacionCliente } from '../../domain/enums/tipo-instalacion-cliente.enum';
import { limitesDeFiltro } from './filtro-fechas';

export type FiltrosInstalacionesInput = {
  search?: string;
  clienteId?: number;
  tecnicoId?: number;
  servicioInternetId?: number;
  ticketId?: number;
  asesorId?: number;
  creadoPorId?: number;
  completadoPorId?: number;
  estado?: EstadoInstalacionCliente;
  tipo?: TipoInstalacionCliente;
  fechaProgramadaDesde?: string;
  fechaProgramadaHasta?: string;
  fechaFinalizacionDesde?: string;
  fechaFinalizacionHasta?: string;
};

/** De lo que llega en la petición a lo que entiende la consulta. */
export function filtrosDeListado(
  input: FiltrosInstalacionesInput,
): ClienteInstalacionFiltros {
  const programada = limitesDeFiltro(
    input.fechaProgramadaDesde,
    input.fechaProgramadaHasta,
  );
  const finalizacion = limitesDeFiltro(
    input.fechaFinalizacionDesde,
    input.fechaFinalizacionHasta,
  );

  return {
    search: input.search ?? null,
    clienteId: input.clienteId ?? null,
    tecnicoId: input.tecnicoId ?? null,
    servicioInternetId: input.servicioInternetId ?? null,
    ticketId: input.ticketId ?? null,
    asesorId: input.asesorId ?? null,
    creadoPorId: input.creadoPorId ?? null,
    completadoPorId: input.completadoPorId ?? null,
    estado: input.estado ?? null,
    tipo: input.tipo ?? null,
    fechaProgramadaDesde: programada.desde,
    fechaProgramadaHasta: programada.hasta,
    fechaFinalizacionDesde: finalizacion.desde,
    fechaFinalizacionHasta: finalizacion.hasta,
  };
}
