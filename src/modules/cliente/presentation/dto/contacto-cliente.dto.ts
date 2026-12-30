import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { RelacionContactoCliente } from '../../domain/enums/relacion-contacto-cliente.enum';

/** Un contacto adicional del cliente. */
export class CrearContactoClienteDto {
  /** Nombre de la persona (hasta 120 caracteres) */
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre: string;

  /** Teléfono (7 a 20 caracteres: números, espacios, guiones, paréntesis o + al inicio) */
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  telefono: string;

  /** Quién es para el cliente; por defecto OTRO */
  @IsOptional()
  @IsEnum(RelacionContactoCliente)
  relacion?: RelacionContactoCliente;

  /** Si el número recibe WhatsApp; por defecto no */
  @IsOptional()
  @IsBoolean()
  whatsapp?: boolean;

  /** Nota corta (hasta 200 caracteres) */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  nota?: string;
}

/** Contacto anotado en el alta del cliente. */
export class CrearContactoAltaDto extends CrearContactoClienteDto {
  /** El número propio del cliente: a lo sumo uno; la ficha lo copia en `telefono` */
  @IsOptional()
  @IsBoolean()
  esPrincipal?: boolean;
}

/** Edición: lo que no llega no cambia; `nota: null` la quita. */
export class ActualizarContactoClienteDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  telefono?: string;

  @IsOptional()
  @IsEnum(RelacionContactoCliente)
  relacion?: RelacionContactoCliente;

  @IsOptional()
  @IsBoolean()
  whatsapp?: boolean;

  /** Hasta 200 caracteres; `null` la quita */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  nota?: string | null;
}

export class ContactoClienteResponseDto {
  id: number;
  clienteId: number;
  nombre: string;
  telefono: string;
  relacion: RelacionContactoCliente;
  whatsapp: boolean;
  /** El número que se muestra en facturas y listados. */
  esPrincipal: boolean;
  nota: string | null;
  creadoEn: string;
  actualizadoEn: string;
}
