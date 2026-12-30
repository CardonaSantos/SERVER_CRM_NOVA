import { RelacionContactoCliente } from '../../domain/enums/relacion-contacto-cliente.enum';
import {
  ClienteContactoRepositoryPort,
  ContactoClienteReadModel,
  DatosContactoGuardado,
} from '../../domain/ports/cliente-contacto-repository.port';
import { ClienteContactoPrincipalDuplicadoError } from '../../domain/errors/cliente.errors';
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
    datos: Partial<DatosContactoGuardado> = {},
  ): ContactoClienteReadModel {
    const fila: ContactoClienteReadModel = {
      id: this.siguiente++,
      clienteId,
      nombre: 'Rosa',
      telefono: '5555-1234',
      relacion: RelacionContactoCliente.FAMILIAR,
      whatsapp: true,
      nota: null,
      esPrincipal: false,
      creadoEn: FECHA,
      actualizadoEn: FECHA,
      ...datos,
    };
    this.filas.push(fila);
    return fila;
  }

  listar(clienteId: number): Promise<ContactoClienteReadModel[]> {
    return Promise.resolve(
      this.filas
        .filter((f) => f.clienteId === clienteId)
        .sort((a, b) => Number(b.esPrincipal) - Number(a.esPrincipal))
        .map((f) => ({ ...f })),
    );
  }

  contarAdicionales(clienteId: number): Promise<number> {
    return Promise.resolve(
      this.filas.filter((f) => f.clienteId === clienteId && !f.esPrincipal)
        .length,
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
    datos: DatosContactoGuardado,
  ): Promise<ContactoClienteReadModel> {
    return Promise.resolve(this.sembrar(clienteId, datos));
  }

  crearVarios(
    clienteId: number,
    datos: DatosContactoGuardado[],
  ): Promise<void> {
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

  marcarPrincipal(
    contactoId: number,
    esPrincipal: boolean,
    whatsapp: boolean,
  ): Promise<void> {
    const fila = this.filas.find((f) => f.id === contactoId)!;
    if (
      esPrincipal &&
      this.filas.some(
        (f) =>
          f.clienteId === fila.clienteId && f.esPrincipal && f.id !== fila.id,
      )
    ) {
      return Promise.reject(new ClienteContactoPrincipalDuplicadoError());
    }
    Object.assign(fila, { esPrincipal, whatsapp });
    return Promise.resolve();
  }

  eliminar(contactoId: number): Promise<void> {
    const indice = this.filas.findIndex((f) => f.id === contactoId);
    this.filas.splice(indice, 1);
    return Promise.resolve();
  }
}
