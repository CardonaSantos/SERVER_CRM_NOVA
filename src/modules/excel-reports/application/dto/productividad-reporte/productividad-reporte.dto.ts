import { Transform } from 'class-transformer';

import { IsArray, IsInt, IsOptional, Matches, Min } from 'class-validator';

import { normalizeNumberArray } from '../common/query-normalizers';

const DIA = /^\d{4}-\d{2}-\d{2}$/;

export class ExportarProductividadReporteDto {
  /** Día de Guatemala (YYYY-MM-DD). Sin valor: el primer día del mes de `fechaHasta`. */
  @IsOptional()
  @Matches(DIA, { message: 'fechaDesde debe utilizar el formato YYYY-MM-DD' })
  fechaDesde?: string;

  /** Día de Guatemala (YYYY-MM-DD). Sin valor: hoy. */
  @IsOptional()
  @Matches(DIA, { message: 'fechaHasta debe utilizar el formato YYYY-MM-DD' })
  fechaHasta?: string;

  @IsOptional()
  @Transform(({ value }) => normalizeNumberArray(value))
  @IsArray()
  @IsInt({ each: true, message: 'Cada tecnicoId debe ser un entero' })
  @Min(1, { each: true, message: 'Cada tecnicoId debe ser mayor que cero' })
  tecnicoIds?: number[];
}
