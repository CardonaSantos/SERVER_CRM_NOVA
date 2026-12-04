import { PickType } from '@nestjs/swagger';
import { FiltrarClienteInstalacionesDto } from './listar-cliente-instalaciones-query.dto';

/** Los filtros de la lista que no son el estado ni la página. */
export class ContarClienteInstalacionesQueryDto extends PickType(
  FiltrarClienteInstalacionesDto,
  [
    'search',
    'clienteId',
    'tecnicoId',
    'servicioInternetId',
    'ticketId',
    'asesorId',
    'creadoPorId',
    'completadoPorId',
    'tipo',
    'fechaProgramadaDesde',
    'fechaProgramadaHasta',
    'fechaFinalizacionDesde',
    'fechaFinalizacionHasta',
  ] as const,
) {}
