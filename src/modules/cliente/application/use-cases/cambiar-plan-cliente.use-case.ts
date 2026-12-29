import { Inject, Injectable } from '@nestjs/common';

import {
  CLIENTE_REPOSITORY,
  ClienteRepositoryPort,
} from '../../domain/ports/cliente-repository.port';
import { ClienteNoEncontradoError } from '../../domain/errors/cliente.errors';

export type CambiarPlanClienteInput = {
  clienteId: number;
  servicioInternetId: number;
};

/**
 * Anota el plan que PPPoE ya aplicó en el router. La siguiente factura se
 * genera con él; las emitidas no cambian.
 */
@Injectable()
export class CambiarPlanClienteUseCase {
  constructor(
    @Inject(CLIENTE_REPOSITORY)
    private readonly clientes: ClienteRepositoryPort,
  ) {}

  async execute(input: CambiarPlanClienteInput): Promise<void> {
    const cliente = await this.clientes.findById(input.clienteId);

    if (!cliente || cliente.isEliminado) {
      throw new ClienteNoEncontradoError();
    }

    cliente.actualizarAsignaciones({
      servicioInternetId: input.servicioInternetId,
    });
    await this.clientes.update(cliente);
  }
}
