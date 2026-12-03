import { PickType } from '@nestjs/swagger';
import { ListarRutasCobroQueryDto } from './listar-rutas-cobro-query.dto';

/** Los filtros de la lista que no son la pestaña ni la página. */
export class ContarRutasCobroQueryDto extends PickType(
  ListarRutasCobroQueryDto,
  ['search', 'cobradorId'] as const,
) {}
