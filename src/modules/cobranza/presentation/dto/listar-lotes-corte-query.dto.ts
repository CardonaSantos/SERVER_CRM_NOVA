import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  Matches,
  Min,
} from 'class-validator';
import { PaginacionQueryDto } from 'src/common/http/paginacion-query.dto';
import { ComoArreglo } from 'src/common/http/transformaciones-query';
import {
  EstadoLoteCorte,
  ModoLoteCorte,
} from '../../domain/enums/lote-corte.enum';
import { OrdenLotesCorte } from '../../domain/enums/orden-cobranza.enum';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Por omisión, el de la jornada más reciente primero. `search` no se usa. */
export class ListarLotesCorteQueryDto extends PaginacionQueryDto {
  /** Uno o varios estados (`?estados=PENDIENTE_APROBACION&estados=APROBADO`). */
  @IsOptional()
  @ComoArreglo()
  @IsEnum(EstadoLoteCorte, { each: true })
  estados?: EstadoLoteCorte[];

  /** `SIMULACION` (zonas en solo lista) o `REAL`. */
  @IsOptional()
  @IsEnum(ModoLoteCorte)
  modo?: ModoLoteCorte;

  /** Zona de facturación del lote. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  zonaId?: number;

  /** Jornada desde, `YYYY-MM-DD` (incluida). */
  @IsOptional()
  @Matches(FECHA, { message: 'desde debe tener el formato YYYY-MM-DD' })
  @IsDateString({ strict: true })
  desde?: string;

  /** Jornada hasta, `YYYY-MM-DD` (incluida). */
  @IsOptional()
  @Matches(FECHA, { message: 'hasta debe tener el formato YYYY-MM-DD' })
  @IsDateString({ strict: true })
  hasta?: string;

  /** Orden: `fechaOperativa` (por omisión) o `creadoEn`. */
  @IsOptional()
  @IsEnum(OrdenLotesCorte)
  sortBy?: OrdenLotesCorte;
}
