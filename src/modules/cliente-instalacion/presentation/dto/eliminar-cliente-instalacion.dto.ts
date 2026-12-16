import { IsString, MaxLength, MinLength } from 'class-validator';

export class EliminarClienteInstalacionDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  contrasenaActual: string;
}
