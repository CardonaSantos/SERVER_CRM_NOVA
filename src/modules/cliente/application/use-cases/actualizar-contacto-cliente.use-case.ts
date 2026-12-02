import { Inject, Injectable } from '@nestjs/common';
import {
  ClienteContactoNoEncontradoError,
  ClienteEliminadoError,
  ClienteNoEncontradoError,
} from '../../domain/errors/cliente.errors';
import {
  CLIENTE_CONTACTO_REPOSITORY,
  ClienteContactoRepositoryPort,
  ContactoClienteReadModel,
} from '../../domain/ports/cliente-contacto-repository.port';
import {
  CLIENTE_REPOSITORY,
  ClienteRepositoryPort,
} from '../../domain/ports/cliente-repository.port';
import {
  DatosContactoCliente,
  normalizarContacto,
} from '../../domain/policies/contacto.policy';

export type ActualizarContactoClienteInput = {
  clienteId: number;
  contactoId: number;
  /** Lo que no llega no cambia; `nota: null` la quita. */
  cambios: Partial<DatosContactoCliente>;
};

@Injectable()
export class ActualizarContactoClienteUseCase {
  constructor(
    @Inject(CLIENTE_REPOSITORY)
    private readonly clientes: ClienteRepositoryPort,
    @Inject(CLIENTE_CONTACTO_REPOSITORY)
    private readonly contactos: ClienteContactoRepositoryPort,
  ) {}

  async execute(
    input: ActualizarContactoClienteInput,
  ): Promise<ContactoClienteReadModel> {
    const cliente = await this.clientes.findById(input.clienteId);
    if (!cliente) throw new ClienteNoEncontradoError();
    if (cliente.isEliminado) throw new ClienteEliminadoError();

    const actual = await this.contactos.findById(
      input.clienteId,
      input.contactoId,
    );
    if (!actual) throw new ClienteContactoNoEncontradoError();

    const { nombre, telefono, relacion, whatsapp, nota } = {
      ...actual,
      ...input.cambios,
    };

    return this.contactos.actualizar(
      input.contactoId,
      normalizarContacto({ nombre, telefono, relacion, whatsapp, nota }),
    );
  }
}
