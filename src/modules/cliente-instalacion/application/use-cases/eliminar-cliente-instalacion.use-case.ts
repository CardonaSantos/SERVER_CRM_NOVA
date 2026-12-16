import { Inject, Injectable, Logger } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import { EstadoInstalacionCliente } from '../../domain/enums/estado-instalacion-cliente.enum';
import {
  ClienteInstalacionEstadoInvalidoError,
  ClienteInstalacionNoEncontradaError,
} from '../../domain/errors/cliente-instalacion.errors';
import {
  CLIENTE_INSTALACION_REPOSITORY,
  ClienteInstalacionRepositoryPort,
} from '../../domain/ports/cliente-instalacion-repository.port';
import {
  LIMPIEZA_INSTALACION,
  LimpiezaInstalacionPort,
  ResultadoLiberacionPppoe,
} from '../../domain/ports/limpieza-instalacion.port';
import {
  REAUTENTICACION_OPERADOR,
  ReautenticacionOperadorPort,
} from '../ports/reautenticacion-operador.port';

export type EliminarClienteInstalacionInput = {
  id: number;
  operadorId: number;
  contrasenaActual: string;
};

export type EliminarClienteInstalacionResult = {
  id: number;
  pppoe: ResultadoLiberacionPppoe;
};

const ELIMINABLES: EstadoInstalacionCliente[] = [
  EstadoInstalacionCliente.PROGRAMADA,
  EstadoInstalacionCliente.REPROGRAMADA,
  EstadoInstalacionCliente.CANCELADA,
];

/** Borra una instalación creada por error. */
@Injectable()
export class EliminarClienteInstalacionUseCase {
  private readonly logger = new Logger(EliminarClienteInstalacionUseCase.name);

  constructor(
    @Inject(CLIENTE_INSTALACION_REPOSITORY)
    private readonly instalaciones: ClienteInstalacionRepositoryPort,

    @Inject(LIMPIEZA_INSTALACION)
    private readonly limpieza: LimpiezaInstalacionPort,

    @Inject(REAUTENTICACION_OPERADOR)
    private readonly reautenticacion: ReautenticacionOperadorPort,

    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,

    @Inject(RELOJ)
    private readonly reloj: RelojPort,
  ) {}

  async execute(
    input: EliminarClienteInstalacionInput,
  ): Promise<EliminarClienteInstalacionResult> {
    await this.reautenticacion.confirmar(
      input.operadorId,
      input.contrasenaActual,
    );

    const pppoe = await this.unidad.ejecutar(async () => {
      const instalacion = await this.instalaciones.findById(input.id);

      if (!instalacion) {
        throw new ClienteInstalacionNoEncontradaError();
      }

      if (!ELIMINABLES.includes(instalacion.estado)) {
        throw new ClienteInstalacionEstadoInvalidoError(
          'Solo se elimina una instalación programada, reprogramada o cancelada.',
        );
      }

      const bloqueos = await this.limpieza.bloqueosEliminacion(input.id);

      if (bloqueos.length > 0) {
        throw new ClienteInstalacionEstadoInvalidoError(
          `No se puede eliminar: tiene ${bloqueos.join(', ')}.`,
        );
      }

      const liberada = await this.limpieza.liberarPppoeSinProvisionar({
        instalacionId: input.id,
        operadorId: input.operadorId,
        fecha: this.reloj.ahora(),
      });
      await this.limpieza.devolverClienteSinInstalacion({
        instalacionId: input.id,
        clienteId: instalacion.clienteId,
        operadorId: input.operadorId,
        motivo: 'Instalación eliminada',
      });
      await this.limpieza.eliminar(input.id);

      return liberada;
    });

    this.logger.log(
      `Instalación ${input.id} eliminada por el usuario ${input.operadorId}.`,
    );

    return { id: input.id, pppoe };
  }
}
