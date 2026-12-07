import { Inject, Injectable } from '@nestjs/common';

import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';

import { EstadoCredito } from '../../domain/enums/credito.enum';
import {
  CreditoNoEncontradoError,
  CreditoPagoNoEncontradoError,
} from '../../domain/errors/credito.errors';
import {
  CREDITO_COBRO_REPOSITORY,
  CreditoCobroRepositoryPort,
} from '../../domain/ports/credito-cobro-repository.port';

@Injectable()
export class EliminarPagoCreditoUseCase {
  constructor(
    @Inject(CREDITO_COBRO_REPOSITORY)
    private readonly cobros: CreditoCobroRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO) private readonly unidad: UnidadDeTrabajoPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  /** Borra el pago y devuelve su saldo a las cuotas. */
  execute(input: {
    creditoId: number;
    pagoId: number;
  }): Promise<{ credito: { id: number; estado: EstadoCredito } }> {
    return this.unidad.ejecutar(async () => {
      await this.cobros.bloquear(input.creditoId);
      const credito = await this.cobros.findById(input.creditoId);
      if (!credito) throw new CreditoNoEncontradoError();
      const pago = await this.cobros.findPago(input.pagoId);
      if (!pago || pago.creditoId !== input.creditoId) {
        throw new CreditoPagoNoEncontradoError();
      }

      const cambio = credito.quitarPago(
        pago.aplicaciones,
        this.reloj.fechaOperativa(),
      );
      await this.cobros.eliminarPago(pago.id);
      await this.cobros.guardarCambio(input.creditoId, cambio);

      return { credito: { id: credito.id, estado: cambio.estadoCredito } };
    });
  }
}
