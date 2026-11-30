import { PartialType } from '@nestjs/swagger';
import { CrearZonaFacturacionDto } from './crear-zona-facturacion.dto';

/**
 * Todos los campos son opcionales y ninguno admite `null`. El corte se
 * configura aparte (`PATCH /facturacion-zona/:zonaId/corte`).
 */
export class ActualizarZonaFacturacionDto extends PartialType(
  CrearZonaFacturacionDto,
  { skipNullProperties: false },
) {}
