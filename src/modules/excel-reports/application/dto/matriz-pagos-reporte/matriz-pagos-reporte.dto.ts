import { Transform } from 'class-transformer';

import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  Matches,
  Min,
} from 'class-validator';

import { normalizeNumberArray } from '../common/query-normalizers';

const PERIODO = /^(?:19\d{2}|[2-9]\d{3})(?:0[1-9]|1[0-2])$/;

export class ExportarMatrizPagosReporteDto {
  /** `YYYYMM` del primer mes. Sin valor: cinco meses antes del último. */
  @IsOptional()
  @Matches(PERIODO, {
    message: 'periodoDesde debe utilizar el formato YYYYMM con un mes válido',
  })
  periodoDesde?: string;

  /** `YYYYMM` del último mes. Sin valor: el mes en curso. */
  @IsOptional()
  @Matches(PERIODO, {
    message: 'periodoHasta debe utilizar el formato YYYYMM con un mes válido',
  })
  periodoHasta?: string;

  @IsOptional()
  @Transform(({ value }) => normalizeNumberArray(value))
  @IsArray()
  @IsInt({ each: true, message: 'Cada zonaId debe ser un entero' })
  @Min(1, { each: true, message: 'Cada zonaId debe ser mayor que cero' })
  zonaIds?: number[];

  @IsOptional()
  @Transform(({ value }) => normalizeNumberArray(value))
  @IsArray()
  @IsInt({ each: true, message: 'Cada sectorId debe ser un entero' })
  @Min(1, { each: true, message: 'Cada sectorId debe ser mayor que cero' })
  sectorIds?: number[];

  @IsOptional()
  @Transform(({ value }) => normalizeNumberArray(value))
  @IsArray()
  @ArrayMaxSize(1000, { message: 'Máximo 1000 clientes por reporte' })
  @IsInt({ each: true, message: 'Cada clienteId debe ser un entero' })
  @Min(1, { each: true, message: 'Cada clienteId debe ser mayor que cero' })
  clienteIds?: number[];

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  soloConDeuda?: boolean;
}
