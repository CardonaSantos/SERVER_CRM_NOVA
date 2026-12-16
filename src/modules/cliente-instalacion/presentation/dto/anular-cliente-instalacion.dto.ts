import { IsString, MaxLength, MinLength } from 'class-validator';

export class AnularClienteInstalacionDto {
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  motivo: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  contrasenaActual: string;
}
