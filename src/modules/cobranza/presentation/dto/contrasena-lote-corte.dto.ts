import { IsNotEmpty, IsString } from 'class-validator';

/** Aprobar un lote o reintentar un cliente: operaciones sensibles. */
export class ContrasenaLoteCorteDto {
  /** Contraseña de quien hace el cambio */
  @IsString()
  @IsNotEmpty()
  contrasenaActual: string;
}
