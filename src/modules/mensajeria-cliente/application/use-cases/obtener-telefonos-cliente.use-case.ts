import { Inject, Injectable } from '@nestjs/common';
import {
  DESTINATARIO_QUERY,
  DestinatarioQueryPort,
} from '../../domain/ports/destinatario-query.port';
import { normalizarTelefonos } from '../../domain/policies/telefono.policy';

/** Números de un cliente que reciben mensajes, listos para enviar. */
@Injectable()
export class ObtenerTelefonosClienteUseCase {
  constructor(
    @Inject(DESTINATARIO_QUERY)
    private readonly destinatarios: DestinatarioQueryPort,
  ) {}

  async execute(input: { clienteId: number }): Promise<string[]> {
    const [cliente] = await this.destinatarios.findByIds([input.clienteId]);
    return normalizarTelefonos([cliente?.telefono]);
  }
}
