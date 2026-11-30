import { IsString, MaxLength, MinLength } from 'class-validator';
import { Recortar } from 'src/common/http/transformaciones-query';

export class ExcluirClienteCorteDto {
  /** Por qué no se le debe cortar automáticamente (5–500 caracteres) */
  @Recortar()
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  motivo: string;
}
