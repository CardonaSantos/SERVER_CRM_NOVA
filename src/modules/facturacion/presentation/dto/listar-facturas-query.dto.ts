import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  Matches,
  Min,
} from 'class-validator';
import { PaginacionQueryDto } from 'src/common/http/paginacion-query.dto';
import { EstadoFactura } from '../../domain/enums/estado-factura.enum';

export class ListarFacturasQueryDto extends PaginacionQueryDto {
  /** Zona de facturación */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  zonaId?: number;

  /** Municipio del cliente */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  municipioId?: number;

  /** Departamento del cliente */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  departamentoId?: number;

  /** Sector del cliente */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sectorId?: number;

  /** Estado de la factura */
  @IsOptional()
  @IsEnum(EstadoFactura)
  estado?: EstadoFactura;

  /** Mes facturado (`YYYY-MM`) */
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'mes debe tener el formato YYYY-MM',
  })
  mes?: string;

  /** Quien registró algún pago */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  cobradorId?: number;

  /** Pagos desde este día (`YYYY-MM-DD`, Guatemala) */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'pagoDesde debe tener el formato YYYY-MM-DD',
  })
  @IsISO8601({ strict: true }, { message: 'pagoDesde no es una fecha válida' })
  pagoDesde?: string;

  /** Pagos hasta este día, incluido (`YYYY-MM-DD`, Guatemala) */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'pagoHasta debe tener el formato YYYY-MM-DD',
  })
  @IsISO8601({ strict: true }, { message: 'pagoHasta no es una fecha válida' })
  pagoHasta?: string;
}
