import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

import { Recortar } from 'src/common/http/transformaciones-query';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export class RegistrarPagoCreditoDto {
  /** Cuota a la que se abona. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  cuotaId: number;

  /** Quetzales, hasta 2 decimales; no puede pasar del saldo de la cuota. */
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  monto: number;

  /** Día del pago `YYYY-MM-DD`, hasta hoy. Sin él, ahora. */
  @IsOptional()
  @Matches(FECHA, { message: 'fechaPago debe tener el formato YYYY-MM-DD' })
  @IsDateString({ strict: true })
  fechaPago?: string;

  /** `EFECTIVO`, `DEPOSITO`, `TRANSFERENCIA`… texto libre. */
  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  metodoPago: string;

  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(100)
  referencia?: string;

  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(500)
  observacion?: string;
}

export class EliminarPagoCreditoDto {
  /** La contraseña de quien elimina el pago (sin ella, 401). */
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  contrasenaActual: string;
}

export class PagoRegistradoResponseDto {
  pagoId: number;
  montoAplicado: number;
  cuota: {
    id: number;
    montoPagado: number;
    saldo: number;
    /** `PENDIENTE`, `PARCIAL`, `PAGADA` o `VENCIDA` */
    estado: string;
  };
  credito: { id: number; estado: string };
}

export class CreditoEstadoResponseDto {
  credito: { id: number; estado: string };
}
