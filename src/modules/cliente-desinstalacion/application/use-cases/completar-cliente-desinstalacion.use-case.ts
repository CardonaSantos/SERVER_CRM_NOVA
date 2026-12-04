import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import { ClienteDesinstalacionNoEncontradaError } from '../../domain/errors/cliente-desinstalacion.errors';
import {
  CLIENTE_DESINSTALACION_REPOSITORY,
  ClienteDesinstalacionRepositoryPort,
} from '../../domain/ports/cliente-desinstalacion-repository.port';
import {
  ClienteDesinstalacionResumen,
  resumirDesinstalacion,
} from '../../domain/read-models/cliente-desinstalacion-resumen.read-model';
import { CerrarDesinstalacionService } from '../services/cerrar-desinstalacion.service';

export type CompletarClienteDesinstalacionInput = {
  id: number;
  ejecutadoPorId: number;
  /** Un técnico solo completa lo que tiene asignado; oficina completa cualquiera. */
  soloSiEstaAsignado?: boolean;
  resultado?: string | null;
  observaciones?: string | null;
  fechaFinalizacion?: string;
  equipoRecuperado?: boolean;
  conforme?: boolean | null;
};

/**
 * Cierra el trabajo físico y deja al cliente DESINSTALADO; no repite la baja
 * PPPoE (esa ya ocurrió al aprobar).
 */
import {
  ClienteDesinstalacionPppoeConflictoError,
  ClienteDesinstalacionProhibidaError,
} from '../../domain/errors/cliente-desinstalacion.errors';
import {
  CLIENTE_DESINSTALACION_TECNICO_REPOSITORY,
  ClienteDesinstalacionTecnicoRepositoryPort,
} from '../../domain/ports/cliente-desinstalacion-tecnico-repository.port';
import { ConsultarBajaDesinstalacionService } from '../services/consultar-baja-desinstalacion.service';

@Injectable()
export class CompletarClienteDesinstalacionUseCase {
  constructor(
    @Inject(CLIENTE_DESINSTALACION_REPOSITORY)
    private readonly desinstalaciones: ClienteDesinstalacionRepositoryPort,

    @Inject(RELOJ)
    private readonly reloj: RelojPort,

    private readonly cierre: CerrarDesinstalacionService,

    private readonly bajas: ConsultarBajaDesinstalacionService,

    @Inject(CLIENTE_DESINSTALACION_TECNICO_REPOSITORY)
    private readonly tecnicos: ClienteDesinstalacionTecnicoRepositoryPort,
  ) {}

  async execute(
    input: CompletarClienteDesinstalacionInput,
  ): Promise<ClienteDesinstalacionResumen> {
    const desinstalacion = await this.desinstalaciones.findById(input.id);

    if (!desinstalacion) {
      throw new ClienteDesinstalacionNoEncontradaError();
    }

    if (input.soloSiEstaAsignado) {
      await this.exigirAsignacion(input);
    }

    if (
      desinstalacion.isEnProceso &&
      (await this.bajas.consultar(desinstalacion)).cuentaSinEliminar
    ) {
      throw new ClienteDesinstalacionPppoeConflictoError(
        'La baja PPPoE no está confirmada. Recupere la operación antes de completar.',
      );
    }

    desinstalacion.completar({
      ejecutadoPorId: input.ejecutadoPorId,
      resultado: input.resultado,
      observaciones: input.observaciones,
      fechaFinalizacion: input.fechaFinalizacion
        ? new Date(input.fechaFinalizacion)
        : this.reloj.ahora(),
      equipoRecuperado: input.equipoRecuperado,
      conforme: input.conforme,
    });

    return resumirDesinstalacion(
      await this.cierre.guardarCompletada(desinstalacion),
    );
  }

  private async exigirAsignacion(
    input: CompletarClienteDesinstalacionInput,
  ): Promise<void> {
    const asignados = await this.tecnicos.findByDesinstalacionId(input.id);

    if (
      !asignados.some(
        (t) => t.toPrimitives().tecnicoId === input.ejecutadoPorId,
      )
    ) {
      throw new ClienteDesinstalacionProhibidaError(
        'Solo un técnico asignado a la desinstalación puede completarla.',
      );
    }
  }
}
