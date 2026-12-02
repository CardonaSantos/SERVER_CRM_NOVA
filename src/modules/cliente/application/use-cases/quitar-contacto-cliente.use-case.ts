import { Inject, Injectable } from '@nestjs/common';
import {
  ClienteContactoNoEncontradoError,
  ClienteEliminadoError,
  ClienteNoEncontradoError,
} from '../../domain/errors/cliente.errors';
import {
  CLIENTE_CONTACTO_REPOSITORY,
  ClienteContactoRepositoryPort,
} from '../../domain/ports/cliente-contacto-repository.port';
import {
  CLIENTE_REPOSITORY,
  ClienteRepositoryPort,
} from '../../domain/ports/cliente-repository.port';

/** Borra el contacto: no guarda historia, porque no la tiene. */
@Injectable()
export class QuitarContactoClienteUseCase {
  constructor(
    @Inject(CLIENTE_REPOSITORY)
    private readonly clientes: ClienteRepositoryPort,
    @Inject(CLIENTE_CONTACTO_REPOSITORY)
    private readonly contactos: ClienteContactoRepositoryPort,
  ) {}

  async execute(input: {
    clienteId: number;
    contactoId: number;
  }): Promise<void> {
    const cliente = await this.clientes.findById(input.clienteId);
    if (!cliente) throw new ClienteNoEncontradoError();
    if (cliente.isEliminado) throw new ClienteEliminadoError();

    if (!(await this.contactos.findById(input.clienteId, input.contactoId))) {
      throw new ClienteContactoNoEncontradoError();
    }

    await this.contactos.eliminar(input.contactoId);
  }
}
