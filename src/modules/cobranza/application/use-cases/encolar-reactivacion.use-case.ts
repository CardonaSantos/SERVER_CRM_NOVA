import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  MENSAJERIA_CLIENTE,
  MensajeriaClienteFacadePort,
} from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.facade.port';
import { TipoComunicacion } from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';
import {
  CARTERA_MORA_QUERY,
  CarteraMoraQueryPort,
} from '../../domain/ports/cartera-mora-query.port';
import {
  claveReactivacion,
  variablesReactivacion,
} from '../../domain/policies/reactivacion.policy';
import { COBRANZA_CONFIG, CobranzaConfig } from '../ports/cobranza-config.port';

export type EncolarReactivacionInput = {
  operacionId: number;
  clienteId: number;
};

export type EncolarReactivacionResult =
  | 'ENCOLADA'
  | 'YA_REGISTRADA'
  | 'SIN_PLANTILLA'
  | 'CLIENTE_NO_ENCONTRADO';

/**
 * Mensaje de reactivación cuando una persona reconecta a un cliente (C2,
 * §5.6): se registra en la cola y se pide el envío en el momento, porque es
 * una acción manual (C19). Sale solo con el envío automático encendido. Sin
 * plantilla no se registra nada.
 */
@Injectable()
export class EncolarReactivacionUseCase {
  private readonly logger = new Logger(EncolarReactivacionUseCase.name);

  constructor(
    @Inject(CARTERA_MORA_QUERY)
    private readonly cartera: CarteraMoraQueryPort,
    @Inject(MENSAJERIA_CLIENTE)
    private readonly mensajeria: MensajeriaClienteFacadePort,
    @Inject(COBRANZA_CONFIG) private readonly config: CobranzaConfig,
  ) {}

  async execute(
    input: EncolarReactivacionInput,
  ): Promise<EncolarReactivacionResult> {
    const plantilla = this.config.plantillaReactivacion;
    if (!plantilla) {
      this.logger.warn(
        `Sin REACTIVACION_SERVICIO_PLANTILLA: la operación ${input.operacionId} no avisa al cliente.`,
      );
      return 'SIN_PLANTILLA';
    }
    const cliente = (
      await this.cartera.clientesParaCorte([input.clienteId])
    ).get(input.clienteId);
    if (!cliente) return 'CLIENTE_NO_ENCONTRADO';

    const encolada = await this.mensajeria.encolarComunicacion({
      claveIdempotencia: claveReactivacion(input.operacionId),
      clienteId: input.clienteId,
      tipo: TipoComunicacion.REACTIVACION,
      plantilla,
      variables: variablesReactivacion({ nombre: cliente.nombre }),
    });
    if (!encolada.creada) return 'YA_REGISTRADA';

    await this.mensajeria.enviarAhora(encolada.comunicacionId);
    return 'ENCOLADA';
  }
}
