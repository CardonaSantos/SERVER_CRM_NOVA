import { limitesDeFiltroDeFechas } from 'src/common/reloj/limites-de-filtro';
import { EstadoDesinstalacionCliente } from '../../domain/enums/estado-desinstalacion-cliente.enum';
import { MotivoDesinstalacionCliente } from '../../domain/enums/motivo-desinstalacion-cliente.enum';
import { TipoDesinstalacionCliente } from '../../domain/enums/tipo-desinstalacion-cliente.enum';
import { ClienteDesinstalacionDatosInvalidosError } from '../../domain/errors/cliente-desinstalacion.errors';
import { ClienteDesinstalacionFiltros } from '../../domain/read-models/cliente-desinstalacion.read-model';

export type FiltrosDesinstalacionesInput = {
  search?: string;
  clienteId?: number;
  servicioInternetId?: number;
  ticketId?: number;
  accesoInternetId?: number;
  solicitadoPorId?: number;
  ejecutadoPorId?: number;
  creadoPorId?: number;
  estado?: EstadoDesinstalacionCliente;
  tipo?: TipoDesinstalacionCliente;
  motivo?: MotivoDesinstalacionCliente;
  fechaProgramadaDesde?: string;
  fechaProgramadaHasta?: string;
  fechaFinalizacionDesde?: string;
  fechaFinalizacionHasta?: string;
};

/** Los filtros comunes de la lista y sus contadores. */
export function filtrosDeListado(
  input: FiltrosDesinstalacionesInput,
): ClienteDesinstalacionFiltros {
  const rango = (desde?: string, hasta?: string) =>
    limitesDeFiltroDeFechas(
      desde,
      hasta,
      (mensaje) => new ClienteDesinstalacionDatosInvalidosError(mensaje),
    );
  const programada = rango(
    input.fechaProgramadaDesde,
    input.fechaProgramadaHasta,
  );
  const finalizacion = rango(
    input.fechaFinalizacionDesde,
    input.fechaFinalizacionHasta,
  );

  return {
    search: input.search ?? null,
    clienteId: input.clienteId ?? null,
    servicioInternetId: input.servicioInternetId ?? null,
    ticketId: input.ticketId ?? null,
    accesoInternetId: input.accesoInternetId ?? null,
    solicitadoPorId: input.solicitadoPorId ?? null,
    ejecutadoPorId: input.ejecutadoPorId ?? null,
    creadoPorId: input.creadoPorId ?? null,
    estado: input.estado ?? null,
    tipo: input.tipo ?? null,
    motivo: input.motivo ?? null,
    fechaProgramadaDesde: programada.desde,
    fechaProgramadaHasta: programada.hasta,
    fechaFinalizacionDesde: finalizacion.desde,
    fechaFinalizacionHasta: finalizacion.hasta,
  };
}
