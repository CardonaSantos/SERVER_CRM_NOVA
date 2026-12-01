import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  Min,
} from 'class-validator';
import { ComoBooleano } from 'src/common/http/transformaciones-query';
import { PaginacionQueryDto } from 'src/common/http/paginacion-query.dto';
import { EstadoCobranzaCliente } from '../../domain/enums/estado-cobranza-cliente.enum';
import {
  EstadoOperativoCliente,
  EstadoOperativoLegacy,
} from '../../domain/enums/estado-operativo-cliente.enum';

export const ESTADOS_CLIENTE_FILTRABLES = [
  ...Object.values(EstadoOperativoCliente),
  ...Object.values(EstadoOperativoLegacy),
];

export const CUENTA_PPPOE_FILTRO = ['CON_CUENTA', 'SIN_CUENTA'] as const;

export class ListarClientesQueryDto extends PaginacionQueryDto {
  /** Zona de facturación */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  zonaId?: number;

  /** Municipio */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  municipioId?: number;

  /** Departamento */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  departamentoId?: number;

  /** Sector */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sectorId?: number;

  /** Estado operativo */
  @IsOptional()
  @IsIn(ESTADOS_CLIENTE_FILTRABLES)
  estado?: string;

  /** Estado de cobranza */
  @IsOptional()
  @IsEnum(EstadoCobranzaCliente)
  estadoCobranza?: EstadoCobranzaCliente;

  /** Plan de internet */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  servicioInternetId?: number;

  /** Router MikroTik */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  routerId?: number;

  /** Asesor */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  asesorId?: number;

  /** true: con facturas por pagar; false: sin ninguna */
  @IsOptional()
  @ComoBooleano()
  @IsBoolean()
  conSaldo?: boolean;

  /** true: solo los excluidos del corte automático; false: solo los demás */
  @IsOptional()
  @ComoBooleano()
  @IsBoolean()
  excluidoCorte?: boolean;

  /** Con o sin cuenta PPPoE vigente */
  @IsOptional()
  @IsIn(CUENTA_PPPOE_FILTRO)
  pppoe?: (typeof CUENTA_PPPOE_FILTRO)[number];
}
