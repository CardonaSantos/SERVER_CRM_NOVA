import { Inject, Injectable } from '@nestjs/common';

import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';

import { CreditoClienteNoEncontradoError } from '../../domain/errors/credito.errors';
import {
  EXPEDIENTE_REPOSITORY,
  ExpedienteRepositoryPort,
} from '../../domain/ports/expediente-repository.port';
import {
  DatosExpediente,
  ExpedienteVista,
} from '../../domain/read-models/expediente.read-model';

@Injectable()
export class GuardarExpedienteUseCase {
  constructor(
    @Inject(EXPEDIENTE_REPOSITORY)
    private readonly expedientes: ExpedienteRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO) private readonly unidad: UnidadDeTrabajoPort,
  ) {}

  /**
   * Reemplaza los datos y las referencias. Si no tiene deudas, el detalle de
   * deudas no se guarda.
   */
  async execute(
    clienteId: number,
    datos: DatosExpediente,
  ): Promise<ExpedienteVista> {
    return this.unidad.ejecutar(async () => {
      if (!(await this.expedientes.clienteExiste(clienteId))) {
        throw new CreditoClienteNoEncontradoError();
      }
      await this.expedientes.guardarDatos(clienteId, {
        ...datos,
        detalleDeudas: datos.tieneDeudas ? datos.detalleDeudas : null,
      });
      return (await this.expedientes.findByCliente(clienteId))!;
    });
  }
}
