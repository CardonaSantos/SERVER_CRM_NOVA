import { Transform } from 'class-transformer';

import { IsArray, IsInt, IsOptional, Matches, Min } from 'class-validator';

import { normalizeNumberArray } from '../common/query-normalizers';

const PERIODO = /^(?:19\d{2}|[2-9]\d{3})(?:0[1-9]|1[0-2])$/;

export class ExportarIngresosPlanReporteDto {
  /** `YYYYMM` del primer mes facturado. Sin valor: el mes en curso. */
  @IsOptional()
  @Matches(PERIODO, {
    message: 'periodoDesde debe utilizar el formato YYYYMM con un mes válido',
  })
  periodoDesde?: string;

  /** `YYYYMM` del último mes facturado. Sin valor: el mes en curso. */
  @IsOptional()
  @Matches(PERIODO, {
    message: 'periodoHasta debe utilizar el formato YYYYMM con un mes válido',
  })
  periodoHasta?: string;

  @IsOptional()
  @Transform(({ value }) => normalizeNumberArray(value))
  @IsArray()
  @IsInt({ each: true, message: 'Cada planId debe ser un entero' })
  @Min(1, { each: true, message: 'Cada planId debe ser mayor que cero' })
  planIds?: number[];

  @IsOptional()
  @Transform(({ value }) => normalizeNumberArray(value))
  @IsArray()
  @IsInt({ each: true, message: 'Cada zonaId debe ser un entero' })
  @Min(1, { each: true, message: 'Cada zonaId debe ser mayor que cero' })
  zonaIds?: number[];
}
