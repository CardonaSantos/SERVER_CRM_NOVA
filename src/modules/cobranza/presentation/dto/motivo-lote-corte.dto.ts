import { IsString, Length } from 'class-validator';
import { Recortar } from 'src/common/http/transformaciones-query';

/** Cancelar un lote o excluir un cliente de él. */
export class MotivoLoteCorteDto {
  /** Por qué (5 a 500 caracteres). */
  @Recortar()
  @IsString()
  @Length(5, 500)
  motivo: string;
}
