import { IsDateString, IsEnum, IsOptional, Matches } from 'class-validator';
import { PaginacionQueryDto } from 'src/common/http/paginacion-query.dto';
import { ComoArreglo } from 'src/common/http/transformaciones-query';
import {
  EstadoComunicacion,
  TipoComunicacion,
} from '../../domain/enums/comunicacion.enum';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** `search` busca en la plantilla. Por omisión, la más reciente primero. */
export class ListarComunicacionesClienteQueryDto extends PaginacionQueryDto {
  /** Uno o varios tipos (`?tipos=AVISO_MORA&tipos=SUSPENSION`). */
  @IsOptional()
  @ComoArreglo()
  @IsEnum(TipoComunicacion, { each: true })
  tipos?: TipoComunicacion[];

  /** Uno o varios estados (`?estados=ENVIADA&estados=FALLIDA`). */
  @IsOptional()
  @ComoArreglo()
  @IsEnum(EstadoComunicacion, { each: true })
  estados?: EstadoComunicacion[];

  /** Registradas desde, `YYYY-MM-DD` (incluida). */
  @IsOptional()
  @Matches(FECHA, { message: 'desde debe tener el formato YYYY-MM-DD' })
  @IsDateString({ strict: true })
  desde?: string;

  /** Registradas hasta, `YYYY-MM-DD` (incluida). */
  @IsOptional()
  @Matches(FECHA, { message: 'hasta debe tener el formato YYYY-MM-DD' })
  @IsDateString({ strict: true })
  hasta?: string;
}
