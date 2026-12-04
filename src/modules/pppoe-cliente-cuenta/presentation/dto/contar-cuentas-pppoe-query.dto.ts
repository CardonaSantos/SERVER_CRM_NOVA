import { OmitType } from '@nestjs/swagger';

import { ListarCuentasPppoeQueryDto } from './listar-cuentas-pppoe-query.dto';

/** Los filtros de la lista que no son el estado de la cuenta ni la página. */
export class ContarCuentasPppoeQueryDto extends OmitType(
  ListarCuentasPppoeQueryDto,
  ['page', 'limit', 'estadoCuenta'] as const,
) {}
