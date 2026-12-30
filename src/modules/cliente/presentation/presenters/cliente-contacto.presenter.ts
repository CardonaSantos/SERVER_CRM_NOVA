import { ContactoClienteReadModel } from '../../domain/ports/cliente-contacto-repository.port';
import { ContactoClienteResponseDto } from '../dto/contacto-cliente.dto';

export class ClienteContactoPresenter {
  static contacto(c: ContactoClienteReadModel): ContactoClienteResponseDto {
    return {
      id: c.id,
      clienteId: c.clienteId,
      nombre: c.nombre,
      telefono: c.telefono,
      relacion: c.relacion,
      whatsapp: c.whatsapp,
      esPrincipal: c.esPrincipal,
      nota: c.nota,
      creadoEn: c.creadoEn.toISOString(),
      actualizadoEn: c.actualizadoEn.toISOString(),
    };
  }

  static lista(contactos: ContactoClienteReadModel[]) {
    return contactos.map((c) => ClienteContactoPresenter.contacto(c));
  }
}
