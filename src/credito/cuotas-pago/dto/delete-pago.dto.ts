import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class DeletePagoCuotaDto {
  @Type(() => Number)
  @IsInt()
  pagoCuotaId: number;

  /** La contraseña de quien elimina el pago (sin ella, 401). */
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  contrasenaActual: string;
}
