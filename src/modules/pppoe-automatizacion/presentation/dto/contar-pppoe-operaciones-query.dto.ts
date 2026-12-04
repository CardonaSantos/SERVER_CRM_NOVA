import { OmitType } from '@nestjs/swagger';

import { ListarPppoeOperacionesQueryDto } from './listar-pppoe-operaciones-query.dto';

/** Los filtros de la lista que no son el estado, la página ni el orden. */
export class ContarPppoeOperacionesQueryDto extends OmitType(
  ListarPppoeOperacionesQueryDto,
  ['page', 'limit', 'estados', 'ordenPor', 'ordenDireccion'] as const,
) {}
