import { Transform } from 'class-transformer';

import { IsArray, IsIn, IsInt, IsOptional, Min } from 'class-validator';

import {
  ESTADOS_CLIENTE_PPPOE,
  type EstadoClientePppoe,
} from '../../../domain/filters/pppoe-reporte/pppoe-reporte-filters';

import {
  normalizeNumberArray,
  normalizeStringArray,
} from '../common/query-normalizers';

export class ExportarPppoeReporteDto {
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

  /** Estado del cliente. Sin valor: activos, suspendidos, en instalación y pendientes de activar. */
  @IsOptional()
  @Transform(({ value }) => normalizeStringArray(value))
  @IsArray()
  @IsIn(ESTADOS_CLIENTE_PPPOE, {
    each: true,
    message: 'Cada estado de cliente debe ser válido',
  })
  estadosCliente?: EstadoClientePppoe[];
}
