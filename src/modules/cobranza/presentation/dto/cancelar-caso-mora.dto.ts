import { IsString, MaxLength, MinLength } from 'class-validator';
import { Recortar } from 'src/common/http/transformaciones-query';

export class CancelarCasoMoraDto {
  /** Por qué se cancela (5–500 caracteres). Si sigue moroso, mañana se abre otro con aviso y gracia completos */
  @Recortar()
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  motivo: string;
}
