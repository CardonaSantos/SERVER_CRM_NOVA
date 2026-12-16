import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import { ClienteInstalacionNoEncontradaError } from '../../domain/errors/cliente-instalacion.errors';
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
  ClienteInstalacionResumen,
  resumirInstalacion,
} from '../../domain/read-models/cliente-instalacion-resumen.read-model';

export type CancelarClienteInstalacionInput = {
  id: number;
  /** Sale del actor autenticado. */
  operadorId: number;
  motivo: string;
  observaciones?: string | null;
  fechaCancelacion?: string | Date;
};

export type InstalacionDescartadaResult = ClienteInstalacionResumen & {
  pppoe: ResultadoLiberacionPppoe;
};

/**
 * Cancela y, en la misma transacción, da de baja la prealta PPPoE que nunca
 * llegó al router y saca al cliente de `EN_INSTALACION`.
 */
@Injectable()
export class CancelarClienteInstalacionUseCase {
  constructor(
    @Inject(CLIENTE_INSTALACION_REPOSITORY)
    private readonly instalaciones: ClienteInstalacionRepositoryPort,

    @Inject(LIMPIEZA_INSTALACION)
    private readonly limpieza: LimpiezaInstalacionPort,

    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,

    @Inject(RELOJ)
    private readonly reloj: RelojPort,
  ) {}

  execute(
    input: CancelarClienteInstalacionInput,
  ): Promise<InstalacionDescartadaResult> {
    return this.unidad.ejecutar(async () => {
      const instalacion = await this.instalaciones.findById(input.id);

      if (!instalacion) {
        throw new ClienteInstalacionNoEncontradaError();
      }

      const fecha = input.fechaCancelacion
        ? new Date(input.fechaCancelacion)
        : this.reloj.ahora();

      instalacion.cancelar({
        motivo: input.motivo,
        observaciones: input.observaciones,
        fechaCancelacion: fecha,
      });

      const guardada = await this.instalaciones.save(instalacion);
      const pppoe = await this.limpieza.liberarPppoeSinProvisionar({
        instalacionId: input.id,
        operadorId: input.operadorId,
        fecha: this.reloj.ahora(),
      });
      await this.limpieza.devolverClienteSinInstalacion({
        instalacionId: input.id,
        clienteId: instalacion.clienteId,
        operadorId: input.operadorId,
        motivo: input.motivo,
      });

      return { ...resumirInstalacion(guardada), pppoe };
    });
  }
}
