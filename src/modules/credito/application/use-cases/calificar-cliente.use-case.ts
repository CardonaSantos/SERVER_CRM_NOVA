import { Inject, Injectable } from '@nestjs/common';

import { CreditoClienteNoEncontradoError } from '../../domain/errors/credito.errors';
import {
  calificarCliente,
  evaluarPagos,
} from '../../domain/policies/calificacion-cliente.policy';
import {
  CALIFICACION_QUERY,
  CalificacionQueryPort,
} from '../../domain/ports/calificacion-query.port';
import { CalificacionDetalle } from '../../domain/read-models/credito.read-model';

@Injectable()
export class CalificarClienteUseCase {
  constructor(
    @Inject(CALIFICACION_QUERY)
    private readonly consulta: CalificacionQueryPort,
  ) {}

  async execute(clienteId: number): Promise<CalificacionDetalle> {
    const pagos = await this.consulta.pagosPorFactura(clienteId);
    if (!pagos) throw new CreditoClienteNoEncontradoError();
    const facturas = evaluarPagos(pagos);
    return { calificacion: calificarCliente(facturas), facturas };
  }
}
