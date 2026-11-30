import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  Matches,
  Min,
} from 'class-validator';
import { PaginacionQueryDto } from 'src/common/http/paginacion-query.dto';
import {
  ComoArreglo,
  ComoBooleano,
} from 'src/common/http/transformaciones-query';
import { EstadoCasoMora } from '../../domain/enums/caso-mora.enum';
import { OrdenCasosMora } from '../../domain/enums/orden-cobranza.enum';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** `search` busca en el nombre y apellidos del cliente. Por omisión, el más nuevo primero. */
export class ListarCasosMoraQueryDto extends PaginacionQueryDto {
  /** Uno o varios estados (`?estados=ABIERTO&estados=EN_COLA`). */
  @IsOptional()
  @ComoArreglo()
  @IsEnum(EstadoCasoMora, { each: true })
  estados?: EstadoCasoMora[];

  /** Zona de facturación del caso. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  zonaId?: number;

  /** Casos de un cliente. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clienteId?: number;

  /** `true`: solo de zonas en solo lista (sin aviso real); `false`: solo con aviso real. */
  @IsOptional()
  @ComoBooleano()
  @IsBoolean()
  simulados?: boolean;

  /** Abiertos desde, `YYYY-MM-DD` (incluida). */
  @IsOptional()
  @Matches(FECHA, { message: 'desde debe tener el formato YYYY-MM-DD' })
  @IsDateString({ strict: true })
  desde?: string;

  /** Abiertos hasta, `YYYY-MM-DD` (incluida). */
  @IsOptional()
  @Matches(FECHA, { message: 'hasta debe tener el formato YYYY-MM-DD' })
  @IsDateString({ strict: true })
  hasta?: string;

  /** Orden: `creadoEn` (por omisión), `cortarDesde` o `montoVencido`. */
  @IsOptional()
  @IsEnum(OrdenCasosMora)
  sortBy?: OrdenCasosMora;
}
