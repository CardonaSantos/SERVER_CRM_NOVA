import { IsISO8601, IsOptional, Matches } from 'class-validator';

const DIA = /^\d{4}-\d{2}-\d{2}$/;

export class ListarPagosRutaQueryDto {
  /** Pagos desde este día (`YYYY-MM-DD`, Guatemala) */
  @IsOptional()
  @Matches(DIA, { message: 'desde debe tener el formato YYYY-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'desde no es una fecha válida' })
  desde?: string;

  /** Pagos hasta este día, incluido (`YYYY-MM-DD`, Guatemala) */
  @IsOptional()
  @Matches(DIA, { message: 'hasta debe tener el formato YYYY-MM-DD' })
  @IsISO8601({ strict: true }, { message: 'hasta no es una fecha válida' })
  hasta?: string;
}
