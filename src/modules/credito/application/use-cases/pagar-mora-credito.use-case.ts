import { Inject, Injectable } from '@nestjs/common';

import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';

import { EstadoCredito } from '../../domain/enums/credito.enum';
import {
  CreditoMoraNoEncontradaError,
  CreditoNoEncontradoError,
} from '../../domain/errors/credito.errors';
import {
  CREDITO_COBRO_REPOSITORY,
  CreditoCobroRepositoryPort,
} from '../../domain/ports/credito-cobro-repository.port';

@Injectable()
export class PagarMoraCreditoUseCase {
  constructor(
    @Inject(CREDITO_COBRO_REPOSITORY)
    private readonly cobros: CreditoCobroRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO) private readonly unidad: UnidadDeTrabajoPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  execute(input: {
    creditoId: number;
    moraId: number;
    usuarioId: number;
  }): Promise<{ credito: { id: number; estado: EstadoCredito } }> {
    return this.unidad.ejecutar(async () => {
      await this.cobros.bloquear(input.creditoId);
      const credito = await this.cobros.findById(input.creditoId);
      if (!credito) throw new CreditoNoEncontradoError();
      if (
        (await this.cobros.findCreditoDeMora(input.moraId)) !== input.creditoId
      ) {
        throw new CreditoMoraNoEncontradaError();
      }

      const cambio = credito.pagarMora(
        input.moraId,
        this.reloj.fechaOperativa(),
      );
      await this.cobros.marcarMoraPagada(
        input.moraId,
        input.usuarioId,
        this.reloj.ahora(),
      );
      await this.cobros.guardarCambio(input.creditoId, cambio);

      return { credito: { id: credito.id, estado: cambio.estadoCredito } };
    });
  }
}
