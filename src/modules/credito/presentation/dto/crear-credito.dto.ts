import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { Recortar } from 'src/common/http/transformaciones-query';

import {
  FrecuenciaPago,
  InteresTipo,
  OrigenCredito,
} from '../../domain/enums/credito.enum';
import { PLAZO_MAXIMO_CUOTAS } from '../../domain/policies/plan-credito.policy';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MSG_FECHA = 'la fecha debe tener el formato YYYY-MM-DD';

export class CuotaPersonalizadaDto {
  /** Día de vencimiento `YYYY-MM-DD`. Las cuotas van en orden y después del inicio. */
  @Matches(FECHA, { message: MSG_FECHA })
  @IsDateString({ strict: true })
  fechaVencimiento: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  montoCapital: number;

  /** Por omisión 0. */
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  montoInteres?: number;
}

export class CrearCreditoDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clienteId: number;

  /** Monto total del crédito, enganche incluido. */
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  montoCapital: number;

  /** Por omisión 0; debe ser menor que `montoCapital`. */
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  engancheMonto?: number;

  /** Día en que se recibió el enganche `YYYY-MM-DD`. */
  @IsOptional()
  @Matches(FECHA, { message: MSG_FECHA })
  @IsDateString({ strict: true })
  engancheFecha?: string;

  /** Porcentaje total sobre lo financiado (no por periodo). Por omisión 0; se ignora con cuotas a medida. */
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  interesPorcentaje?: number;

  /** Porcentaje diario de mora sobre el capital de la cuota. Por omisión 0. */
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(100)
  interesMoraPorcentaje?: number;

  /** Por omisión `FIJO`. */
  @IsOptional()
  @IsEnum(InteresTipo)
  interesTipo?: InteresTipo;

  /** `SEMANAL` (7 días), `QUINCENAL` (15), `MENSUAL` (30) o `CUSTOM` (con `cuotas`). */
  @IsEnum(FrecuenciaPago)
  frecuencia: FrecuenciaPago;

  /** Número de cuotas; con `cuotas` debe coincidir o se omite. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PLAZO_MAXIMO_CUOTAS)
  plazoCuotas?: number;

  /** Día de inicio `YYYY-MM-DD`; la primera cuota vence un periodo después. */
  @Matches(FECHA, { message: MSG_FECHA })
  @IsDateString({ strict: true })
  fechaInicio: string;

  /** Por omisión `USUARIO`. */
  @IsOptional()
  @IsEnum(OrigenCredito)
  origenCredito?: OrigenCredito;

  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(1000)
  observaciones?: string;

  /** Cuotas a medida (frecuencia `CUSTOM`); su capital debe sumar lo financiado. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(PLAZO_MAXIMO_CUOTAS)
  @ValidateNested({ each: true })
  @Type(() => CuotaPersonalizadaDto)
  cuotas?: CuotaPersonalizadaDto[];
}
