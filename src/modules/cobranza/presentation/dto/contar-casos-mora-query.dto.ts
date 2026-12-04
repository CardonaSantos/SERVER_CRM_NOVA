import { PickType } from '@nestjs/swagger';
import { ListarCasosMoraQueryDto } from './listar-casos-mora-query.dto';

/** Los filtros de la lista que no son el estado ni la página. */
export class ContarCasosMoraQueryDto extends PickType(ListarCasosMoraQueryDto, [
  'zonaId',
  'clienteId',
  'simulados',
  'desde',
  'hasta',
  'search',
] as const) {}
