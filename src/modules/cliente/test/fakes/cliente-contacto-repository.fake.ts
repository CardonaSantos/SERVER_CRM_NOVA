import { RelacionContactoCliente } from '../../domain/enums/relacion-contacto-cliente.enum';
import {
  ClienteContactoRepositoryPort,
  ContactoClienteReadModel,
} from '../../domain/ports/cliente-contacto-repository.port';
import { DatosContactoCliente } from '../../domain/policies/contacto.policy';

const FECHA = new Date('2026-12-01T12:00:00.000Z');

/** Contactos en memoria. */
export class ClienteContactoRepositoryFake
  implements ClienteContactoRepositoryPort
{
  readonly filas: ContactoClienteReadModel[] = [];
  private siguiente = 1;

  sembrar(
    clienteId: number,
    datos: Partial<DatosContactoCliente> = {},
  ): ContactoClienteReadModel {
    const fila: ContactoClienteReadModel = {
      id: this.siguiente++,
      clienteId,
      nombre: 'Rosa',
      telefono: '5555-1234',
      relacion: RelacionContactoCliente.FAMILIAR,
      whatsapp: true,
      nota: null,
      creadoEn: FECHA,
      actualizadoEn: FECHA,
      ...datos,
    };
    this.filas.push(fila);
    return fila;
  }

  listar(clienteId: number): Promise<ContactoClienteReadModel[]> {
    return Promise.resolve(this.filas.filter((f) => f.clienteId === clienteId));
  }

  contar(clienteId: number): Promise<number> {
    return Promise.resolve(
      this.filas.filter((f) => f.clienteId === clienteId).length,
    );
  }

  findById(
    clienteId: number,
    contactoId: number,
  ): Promise<ContactoClienteReadModel | null> {
    return Promise.resolve(
      this.filas.find(
        (f) => f.id === contactoId && f.clienteId === clienteId,
      ) ?? null,
    );
  }

  crear(
    clienteId: number,
    datos: DatosContactoCliente,
  ): Promise<ContactoClienteReadModel> {
    return Promise.resolve(this.sembrar(clienteId, datos));
  }

  crearVarios(clienteId: number, datos: DatosContactoCliente[]): Promise<void> {
    datos.forEach((d) => this.sembrar(clienteId, d));
    return Promise.resolve();
  }

  actualizar(
    contactoId: number,
    datos: DatosContactoCliente,
  ): Promise<ContactoClienteReadModel> {
    const indice = this.filas.findIndex((f) => f.id === contactoId);
    this.filas[indice] = { ...this.filas[indice], ...datos };
    return Promise.resolve(this.filas[indice]);
  }

  eliminar(contactoId: number): Promise<void> {
    const indice = this.filas.findIndex((f) => f.id === contactoId);
    this.filas.splice(indice, 1);
    return Promise.resolve();
  }
}
