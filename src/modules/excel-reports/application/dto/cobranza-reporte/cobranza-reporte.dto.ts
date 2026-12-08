import { Transform } from 'class-transformer';

import { IsArray, IsEnum, IsInt, IsOptional, Matches, Min } from 'class-validator';

import {
  FacturacionReporteMetodoPago,
  type FacturacionReporteMetodoPago as FacturacionReporteMetodoPagoType,
} from '../../../domain/enums/facturacion-report/facturacion-reporte-metodo-pago.enum';

import {
  FacturacionReporteOrigenPago,
  type FacturacionReporteOrigenPago as FacturacionReporteOrigenPagoType,
} from '../../../domain/enums/facturacion-report/facturacion-reporte-origen-pago.enum';

import { normalizeNumberArray, normalizeStringArray } from '../common/query-normalizers';

const DIA = /^\d{4}-\d{2}-\d{2}$/;

export class ExportarCobranzaReporteDto {
  /**
   * Día de Guatemala (YYYY-MM-DD) del primer pago.
   * Sin valor: el primer día del mes de `fechaHasta`.
   */
  @IsOptional()
  @Matches(DIA, { message: 'fechaDesde debe utilizar el formato YYYY-MM-DD' })
  fechaDesde?: string;

  /** Día de Guatemala (YYYY-MM-DD) del último pago. Sin valor: hoy. */
  @IsOptional()
  @Matches(DIA, { message: 'fechaHasta debe utilizar el formato YYYY-MM-DD' })
  fechaHasta?: string;

  @IsOptional()
  @Transform(({ value }) => normalizeStringArray(value))
  @IsArray()
  @IsEnum(FacturacionReporteMetodoPago, {
    each: true,
    message: 'Cada método de pago debe ser válido',
  })
  metodosPago?: FacturacionReporteMetodoPagoType[];

  @IsOptional()
  @Transform(({ value }) => normalizeStringArray(value))
  @IsArray()
  @IsEnum(FacturacionReporteOrigenPago, {
    each: true,
    message: 'Cada origen de pago debe ser válido',
  })
  origenesPago?: FacturacionReporteOrigenPagoType[];

  @IsOptional()
  @Transform(({ value }) => normalizeNumberArray(value))
  @IsArray()
  @IsInt({ each: true, message: 'Cada cobradorId debe ser un entero' })
  @Min(1, { each: true, message: 'Cada cobradorId debe ser mayor que cero' })
  cobradorIds?: number[];

  @IsOptional()
  @Transform(({ value }) => normalizeNumberArray(value))
  @IsArray()
  @IsInt({ each: true, message: 'Cada rutaId debe ser un entero' })
  @Min(1, { each: true, message: 'Cada rutaId debe ser mayor que cero' })
  rutaIds?: number[];

  @IsOptional()
  @Transform(({ value }) => normalizeNumberArray(value))
  @IsArray()
  @IsInt({ each: true, message: 'Cada zonaId debe ser un entero' })
  @Min(1, { each: true, message: 'Cada zonaId debe ser mayor que cero' })
  zonaIds?: number[];
}
