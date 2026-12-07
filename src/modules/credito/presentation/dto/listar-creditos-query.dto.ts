import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

import { PaginacionQueryDto } from 'src/common/http/paginacion-query.dto';
import { ComoArreglo, Recortar } from 'src/common/http/transformaciones-query';

import { EstadoCredito } from '../../domain/enums/credito.enum';

/** `search` busca en el nombre del cliente y en el número del crédito. */
export class ListarCreditosQueryDto extends PaginacionQueryDto {
  /** Uno o varios estados (`?estados=ACTIVO&estados=EN_MORA`). */
  @IsOptional()
  @ComoArreglo()
  @IsEnum(EstadoCredito, { each: true })
  estados?: EstadoCredito[];

  /** Solo los créditos de ese cliente. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clienteId?: number;
}

/** Contadores: mismos filtros sin el de estado. */
export class ContarCreditosQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clienteId?: number;

  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(255)
  search?: string;
}
