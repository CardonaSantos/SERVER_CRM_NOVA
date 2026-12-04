import { PickType } from '@nestjs/swagger';
import { ListarLotesCorteQueryDto } from './listar-lotes-corte-query.dto';

/** Los filtros de la lista que no son el estado ni la página. */
export class ContarLotesCorteQueryDto extends PickType(
  ListarLotesCorteQueryDto,
  ['modo', 'zonaId', 'desde', 'hasta'] as const,
) {}
