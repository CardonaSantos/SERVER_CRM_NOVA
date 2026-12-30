import { Inject, Injectable } from '@nestjs/common';
import {
  DESTINATARIO_QUERY,
  DestinatarioQueryPort,
} from '../../domain/ports/destinatario-query.port';
import { telefonosDeEnvio } from '../../domain/policies/comunicacion.policy';

/**
 * Números de un cliente que reciben mensajes, listos para enviar. Con la misma
 * regla que las campañas y la cola: vacío si el cliente está eliminado o tiene
 * WhatsApp apagado.
 */
@Injectable()
export class ObtenerTelefonosClienteUseCase {
  constructor(
    @Inject(DESTINATARIO_QUERY)
    private readonly destinatarios: DestinatarioQueryPort,
  ) {}

  async execute(input: { clienteId: number }): Promise<string[]> {
    const [cliente] = await this.destinatarios.findByIds([input.clienteId]);
    if (!cliente || cliente.eliminado || !cliente.whatsappActivo) return [];
    return telefonosDeEnvio(cliente.telefono);
  }
}
