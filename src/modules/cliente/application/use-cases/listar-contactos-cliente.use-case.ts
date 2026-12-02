import { Inject, Injectable } from '@nestjs/common';
import { ClienteNoEncontradoError } from '../../domain/errors/cliente.errors';
import {
  CLIENTE_CONTACTO_REPOSITORY,
  ClienteContactoRepositoryPort,
  ContactoClienteReadModel,
} from '../../domain/ports/cliente-contacto-repository.port';
import {
  CLIENTE_REPOSITORY,
  ClienteRepositoryPort,
} from '../../domain/ports/cliente-repository.port';

/** Los contactos adicionales de un cliente (el teléfono principal y la referencia viven en el cliente). */
@Injectable()
export class ListarContactosClienteUseCase {
  constructor(
    @Inject(CLIENTE_REPOSITORY)
    private readonly clientes: ClienteRepositoryPort,
    @Inject(CLIENTE_CONTACTO_REPOSITORY)
    private readonly contactos: ClienteContactoRepositoryPort,
  ) {}

  async execute(input: {
    clienteId: number;
  }): Promise<ContactoClienteReadModel[]> {
    if (!(await this.clientes.findById(input.clienteId))) {
      throw new ClienteNoEncontradoError();
    }

    return this.contactos.listar(input.clienteId);
  }
}
