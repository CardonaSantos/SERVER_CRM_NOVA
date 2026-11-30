import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { ModoCorteZona } from '../../domain/enums/modo-corte-zona.enum';

/** Lo que no llega no cambia. */
export class ConfigurarCorteZonaFacturacionDto {
  /** Modo de corte: sube un escalón a la vez y baja directo a cualquiera */
  @ValidateIf(
    (dto: ConfigurarCorteZonaFacturacionDto) => dto.modo !== undefined,
  )
  @IsEnum(ModoCorteZona)
  modo?: ModoCorteZona;

  /** Facturas vencidas para entrar en mora; `null` lo quita (solo con el corte desactivado) */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  facturasVencidas?: number | null;

  /** Días entre el aviso de mora y el corte; `null` lo quita (solo con el corte desactivado) */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(30)
  diasGracia?: number | null;

  /** Intentos de corte por cliente antes de dejarlo para revisión */
  @ValidateIf(
    (dto: ConfigurarCorteZonaFacturacionDto) => dto.maxReintentos !== undefined,
  )
  @IsInt()
  @Min(1)
  @Max(10)
  maxReintentos?: number;

  /** Contraseña de quien hace el cambio */
  @IsString()
  @IsNotEmpty()
  contrasenaActual: string;
}
