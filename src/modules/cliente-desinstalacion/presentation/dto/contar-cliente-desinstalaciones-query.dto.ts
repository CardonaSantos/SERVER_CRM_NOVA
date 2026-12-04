import { PickType } from '@nestjs/swagger';
import { FiltrarClienteDesinstalacionesDto } from './listar-cliente-desinstalaciones-query.dto';

/** Los filtros de la lista que no son el estado ni la página. */
export class ContarClienteDesinstalacionesQueryDto extends PickType(
  FiltrarClienteDesinstalacionesDto,
  [
    'search',
    'clienteId',
    'servicioInternetId',
    'ticketId',
    'accesoInternetId',
    'solicitadoPorId',
    'ejecutadoPorId',
    'creadoPorId',
    'tipo',
    'motivo',
    'fechaProgramadaDesde',
    'fechaProgramadaHasta',
    'fechaFinalizacionDesde',
    'fechaFinalizacionHasta',
  ] as const,
) {}
