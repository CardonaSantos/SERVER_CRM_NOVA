import { Inject, Injectable } from '@nestjs/common';

import { CreditoClienteNoEncontradoError } from '../../domain/errors/credito.errors';
import {
  EXPEDIENTE_REPOSITORY,
  ExpedienteRepositoryPort,
} from '../../domain/ports/expediente-repository.port';
import { ExpedienteVista } from '../../domain/read-models/expediente.read-model';

@Injectable()
export class ObtenerExpedienteUseCase {
  constructor(
    @Inject(EXPEDIENTE_REPOSITORY)
    private readonly expedientes: ExpedienteRepositoryPort,
  ) {}

  /** `null` si el cliente existe pero aún no tiene expediente. */
  async execute(clienteId: number): Promise<ExpedienteVista | null> {
    const expediente = await this.expedientes.findByCliente(clienteId);
    if (expediente) return expediente;
    if (!(await this.expedientes.clienteExiste(clienteId))) {
      throw new CreditoClienteNoEncontradoError();
    }
    return null;
  }
}
