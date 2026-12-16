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
} from '../../domain/ports/limpieza-instalacion.port';
import { resumirInstalacion } from '../../domain/read-models/cliente-instalacion-resumen.read-model';
import {
  REAUTENTICACION_OPERADOR,
  ReautenticacionOperadorPort,
} from '../ports/reautenticacion-operador.port';
import { InstalacionDescartadaResult } from './cancelar-cliente-instalacion.use-case';

export type AnularClienteInstalacionInput = {
  id: number;
  operadorId: number;
  operadorNombre?: string | null;
  motivo: string;
  contrasenaActual: string;
};

/** Deshace una instalación completada por error; deja de contar como trabajo hecho. */
@Injectable()
export class AnularClienteInstalacionUseCase {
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
    input: AnularClienteInstalacionInput,
  ): Promise<InstalacionDescartadaResult> {
    await this.reautenticacion.confirmar(
      input.operadorId,
      input.contrasenaActual,
    );

    return this.unidad.ejecutar(async () => {
      const instalacion = await this.instalaciones.findById(input.id);

      if (!instalacion) {
        throw new ClienteInstalacionNoEncontradaError();
      }

      const fecha = this.reloj.ahora();

      instalacion.anular({
        motivo: input.motivo,
        anuladaPor: input.operadorNombre ?? `usuario ${input.operadorId}`,
        fechaCancelacion: fecha,
      });

      const guardada = await this.instalaciones.save(instalacion);
      const pppoe = await this.limpieza.liberarPppoeSinProvisionar({
        instalacionId: input.id,
        operadorId: input.operadorId,
        fecha,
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
