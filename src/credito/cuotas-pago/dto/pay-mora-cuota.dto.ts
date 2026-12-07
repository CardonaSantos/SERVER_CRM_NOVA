import { Type } from 'class-transformer';
import { IsInt } from 'class-validator';

export class PayMoraCuotaDto {
  @Type(() => Number)
  @IsInt()
  moraId: number;
}

/** Lo que recibe el repositorio: el cuerpo más quien cobra, que sale de la sesión. */
export type PayMoraCuotaConUsuario = PayMoraCuotaDto & { userId: number };
