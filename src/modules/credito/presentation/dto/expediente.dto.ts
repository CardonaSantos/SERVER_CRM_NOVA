import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

import { Recortar } from 'src/common/http/transformaciones-query';

import { TipoArchivoExpediente } from '../../domain/enums/credito.enum';

export class ReferenciaExpedienteDto {
  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre: string;

  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  telefono: string;

  @Recortar()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  relacion: string;
}

/** Reemplaza todo: lo que no se envía queda vacío. */
export class GuardarExpedienteDto {
  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(500)
  fuenteIngresos?: string;

  @IsOptional()
  @IsBoolean()
  tieneDeudas?: boolean;

  /** Solo se guarda si `tieneDeudas` es `true`. */
  @IsOptional()
  @Recortar()
  @IsString()
  @MaxLength(1000)
  detalleDeudas?: string;

  /** Hasta 10; sustituye a las anteriores. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => ReferenciaExpedienteDto)
  referencias?: ReferenciaExpedienteDto[];
}

const comoArreglo = ({ value }: { value: unknown }) =>
  value === undefined || value === null
    ? []
    : Array.isArray(value)
      ? value
      : [value];

/** Campos de texto del envío `multipart/form-data`; los archivos van en `archivos`. */
export class SubirArchivosExpedienteDto {
  /** Un tipo por archivo, en el mismo orden. */
  @Transform(comoArreglo)
  @IsArray()
  @IsEnum(TipoArchivoExpediente, { each: true })
  tipos: TipoArchivoExpediente[];

  /** Opcional, por orden; un texto vacío deja el archivo sin descripción. */
  @IsOptional()
  @Transform(comoArreglo)
  @IsArray()
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  descripciones?: string[];
}

export class ReferenciaResponseDto {
  id: number;
  nombre: string;
  telefono: string;
  relacion: string;
}

export class ArchivoExpedienteResponseDto {
  id: number;
  /** `DPI`, `CASA`, `NEGOCIO`, `RECIBO_LUZ` u `OTRO` */
  tipo: string;
  /** Enlace al archivo */
  url: string;
  descripcion: string | null;
  mimeType: string;
  /** Bytes */
  size: number;
  /** ISO 8601 */
  creadoEn: string;
}

export class ExpedienteResponseDto {
  id: number;
  clienteId: number;
  fuenteIngresos: string | null;
  tieneDeudas: boolean | null;
  detalleDeudas: string | null;
  referencias: ReferenciaResponseDto[];
  /** Más reciente primero */
  archivos: ArchivoExpedienteResponseDto[];
  /** ISO 8601 */
  creadoEn: string;
  /** ISO 8601 */
  actualizadoEn: string;
}

export class ExpedienteEnvolturaResponseDto {
  /** `null` si el cliente aún no tiene expediente */
  expediente: ExpedienteResponseDto | null;
}
