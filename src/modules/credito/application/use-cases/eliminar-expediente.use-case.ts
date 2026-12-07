import { Inject, Injectable, Logger } from '@nestjs/common';

import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';

import {
  CreditoArchivoNoEncontradoError,
  CreditoExpedienteNoEncontradoError,
} from '../../domain/errors/credito.errors';
import {
  EXPEDIENTE_REPOSITORY,
  ExpedienteRepositoryPort,
} from '../../domain/ports/expediente-repository.port';
import { UbicacionArchivo } from '../../domain/read-models/expediente.read-model';
import {
  EXPEDIENTE_ALMACEN,
  ExpedienteAlmacenPort,
} from '../ports/expediente-almacen.port';

/** Borra un archivo o todo el expediente: primero la base, después el almacenamiento. */
@Injectable()
export class EliminarExpedienteUseCase {
  private readonly logger = new Logger(EliminarExpedienteUseCase.name);

  constructor(
    @Inject(EXPEDIENTE_REPOSITORY)
    private readonly expedientes: ExpedienteRepositoryPort,
    @Inject(EXPEDIENTE_ALMACEN)
    private readonly almacen: ExpedienteAlmacenPort,
    @Inject(UNIDAD_DE_TRABAJO) private readonly unidad: UnidadDeTrabajoPort,
  ) {}

  async eliminarArchivo(clienteId: number, archivoId: number): Promise<void> {
    const ubicacion = await this.unidad.ejecutar(async () => {
      const archivo = await this.expedientes.findArchivo(clienteId, archivoId);
      if (!archivo) throw new CreditoArchivoNoEncontradoError();
      await this.expedientes.eliminarArchivo(archivoId);
      return archivo;
    });
    await this.borrarDelAlmacen([ubicacion]);
  }

  async eliminarExpediente(clienteId: number): Promise<void> {
    const ubicaciones = await this.unidad.ejecutar(() =>
      this.expedientes.eliminar(clienteId),
    );
    if (!ubicaciones) throw new CreditoExpedienteNoEncontradoError();
    await this.borrarDelAlmacen(ubicaciones);
  }

  private async borrarDelAlmacen(ubicaciones: UbicacionArchivo[]) {
    const resultados = await Promise.allSettled(
      ubicaciones.map((u) => this.almacen.eliminar(u)),
    );
    const fallidos = resultados.filter((r) => r.status === 'rejected').length;
    if (fallidos > 0) {
      this.logger.error(
        `Quedaron ${fallidos} archivos sin borrar del almacenamiento.`,
      );
    }
  }
}
