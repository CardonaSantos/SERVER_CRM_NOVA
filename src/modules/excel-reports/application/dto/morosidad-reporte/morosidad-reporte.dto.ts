import { Transform } from 'class-transformer';

import { IsArray, IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';

import { EstadoCobranzaCliente } from '../../../domain/enums/cliente-report/estado-cobranza-clientes.enum';

import {
  normalizeNumberArray,
  normalizeStringArray,
} from '../common/query-normalizers';

export class ExportarMorosidadReporteDto {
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
  @Transform(({ value }) => normalizeStringArray(value))
  @IsArray()
  @IsEnum(EstadoCobranzaCliente, {
    each: true,
    message: 'Cada estado de cobranza debe ser válido',
  })
  estadosCobranza?: EstadoCobranzaCliente[];

  /** Días de atraso de la factura más antigua. Sin valor: todos los morosos. */
  @IsOptional()
  @Transform(({ value }) => (value === '' ? undefined : Number(value)))
  @IsInt({ message: 'diasAtrasoMinimo debe ser un entero' })
  @Min(0, { message: 'diasAtrasoMinimo no puede ser negativo' })
  @Max(3650, { message: 'diasAtrasoMinimo no puede pasar de 3650' })
  diasAtrasoMinimo?: number;
}
