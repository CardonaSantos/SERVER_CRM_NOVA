import { ContactoTelefono } from '../hexagonal/telefonos-cliente';

export class TelefonoClienteResponseDto {
  /** De quién es el número */
  nombre: string;
  telefono: string;
  /** TITULAR, REFERENCIA, FAMILIAR… */
  relacion: string;
  /** El número principal del cliente */
  esPrincipal: boolean;
  /** Recibe mensajes */
  whatsapp: boolean;
}

export function presentarTelefonos(
  telefonos: ContactoTelefono[],
): TelefonoClienteResponseDto[] {
  return telefonos.map((t) => ({
    nombre: t.nombre,
    telefono: t.telefono,
    relacion: t.relacion,
    esPrincipal: t.esPrincipal,
    whatsapp: t.whatsapp,
  }));
}
