import { IntersectionType, PickType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  Matches,
} from 'class-validator';
import { PaginacionQueryDto } from 'src/common/http/paginacion-query.dto';
import { ComoBooleano } from 'src/common/http/transformaciones-query';
import { Participacion } from '../../domain/enums/participacion.enum';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** El periodo: también es todo lo que recibe el resumen. */
export class PeriodoHistorialQueryDto {
  /** `YYYY-MM-DD`, día completo de Guatemala. */
  @IsOptional()
  @Matches(FECHA, { message: 'desde debe tener el formato YYYY-MM-DD' })
  @IsDateString({ strict: true })
  desde?: string;

  /** `YYYY-MM-DD`, incluido. */
  @IsOptional()
  @Matches(FECHA, { message: 'hasta debe tener el formato YYYY-MM-DD' })
  @IsDateString({ strict: true })
  hasta?: string;
}

/** Filtros de un historial; la exportación recibe los mismos, sin página. */
export class FiltrosHistorialQueryDto extends IntersectionType(
  PeriodoHistorialQueryDto,
  PickType(PaginacionQueryDto, ['sortDir'] as const),
) {
  /** Qué tuvo que ver el usuario. `TECNICO` incluye el apoyo. */
  @IsOptional()
  @IsEnum(Participacion)
  participacion?: Participacion;

  /** Solo tickets: los resueltos, por fecha de cierre. */
  @IsOptional()
  @ComoBooleano()
  @IsBoolean()
  resueltos?: boolean;
}

export class ListarHistorialQueryDto extends IntersectionType(
  FiltrosHistorialQueryDto,
  PickType(PaginacionQueryDto, ['page', 'limit'] as const),
) {}
