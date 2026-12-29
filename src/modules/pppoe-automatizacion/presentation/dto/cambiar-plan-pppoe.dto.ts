import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';

import { SuspenderPppoeManualDto } from './suspender-pppoe-manual.dto';

export class CambiarPlanPppoeDto extends SuspenderPppoeManualDto {
  /** Plan de internet nuevo. Debe tener perfil homologado en el router. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  servicioInternetId: number;
}
