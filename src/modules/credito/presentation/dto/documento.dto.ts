import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

import { PaginacionQueryDto } from 'src/common/http/paginacion-query.dto';
import { Recortar } from 'src/common/http/transformaciones-query';

import { TipoPlantillaLegal } from '../../domain/enums/credito.enum';

const LIMITE_CONTENIDO = 50_000;

export class ListarPlantillasLegalesQueryDto extends PaginacionQueryDto {
  @IsOptional()
  @IsEnum(TipoPlantillaLegal)
  tipo?: TipoPlantillaLegal;

  /** `true` o `false`; sin él, todas. */
  @IsOptional()
  @Transform(({ value }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  activa?: boolean;
}

export class CrearPlantillaLegalDto {
  @IsEnum(TipoPlantillaLegal)
  tipo: TipoPlantillaLegal;

  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre: string;

  /** Texto con variables como `{{cliente.nombreCompleto}}` (ver `GET /plantillas-legales/variables`). */
  @IsString()
  @IsNotEmpty()
  @MaxLength(LIMITE_CONTENIDO)
  contenido: string;

  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  version: string;
}

/** El tipo no cambia: crea otra plantilla. */
export class ActualizarPlantillaLegalDto {
  @IsOptional()
  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  nombre?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(LIMITE_CONTENIDO)
  contenido?: string;

  @IsOptional()
  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  version?: string;
}

export class GenerarDocumentoQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  plantillaId: number;
}

export class CrearContratoDto {
  /** Plantilla de tipo `CONTRATO`, activa. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  plantillaId: number;
}

export class PlantillaLegalItemResponseDto {
  id: number;
  /** `CONTRATO` o `PAGARE` */
  tipo: string;
  nombre: string;
  version: string;
  activa: boolean;
  /** ISO 8601 */
  creadoEn: string;
  /** ISO 8601 */
  actualizadoEn: string;
}

export class PlantillaLegalResponseDto extends PlantillaLegalItemResponseDto {
  contenido: string;
}

export class VariableDocumentoResponseDto {
  clave: string;
  descripcion: string;
}

export class DocumentoGeneradoResponseDto {
  plantilla: { id: number; tipo: string; nombre: string; version: string };
  creditoId: number;
  /** Texto plano listo para mostrar o imprimir */
  texto: string;
  /** Variables que no existen: quedan escritas tal cual */
  sinResolver: string[];
}

export class ContratoResponseDto {
  id: number;
  creditoId: number;
  /** Copia del texto al generarlo */
  contenido: string;
  /** Versión de la plantilla usada */
  version: string;
  /** ISO 8601 */
  firmadoEn: string | null;
  /** ISO 8601 */
  creadoEn: string;
  /** ISO 8601 */
  actualizadoEn: string;
}

export class ContratoEnvolturaResponseDto {
  /** `null` si el crédito aún no tiene contrato */
  contrato: ContratoResponseDto | null;
}
