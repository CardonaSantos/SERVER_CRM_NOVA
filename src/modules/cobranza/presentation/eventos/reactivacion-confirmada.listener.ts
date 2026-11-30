import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import {
  PPPOE_REACTIVACIONES,
  PppoeReactivacionesPort,
  ReactivacionPppoeConfirmada,
} from 'src/modules/pppoe-automatizacion/public/pppoe-reactivaciones.port';
import { EncolarReactivacionUseCase } from '../../application/use-cases/encolar-reactivacion.use-case';

/** Cuando PPPoE confirma una reactivación, sale el mensaje al cliente (§5.6). */
@Injectable()
export class ReactivacionConfirmadaListener
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(ReactivacionConfirmadaListener.name);
  private quitar: (() => void) | null = null;

  private readonly alReactivar = (evento: ReactivacionPppoeConfirmada) => {
    this.encolar
      .execute({
        operacionId: evento.operacionId,
        clienteId: evento.clienteId,
      })
      .catch(() =>
        this.logger.error(
          `Sin mensaje de reactivación de la operación ${evento.operacionId}.`,
        ),
      );
  };

  constructor(
    @Inject(PPPOE_REACTIVACIONES)
    private readonly reactivaciones: PppoeReactivacionesPort,
    private readonly encolar: EncolarReactivacionUseCase,
  ) {}

  onModuleInit(): void {
    this.quitar = this.reactivaciones.suscribir(this.alReactivar);
  }

  onModuleDestroy(): void {
    this.quitar?.();
  }
}
