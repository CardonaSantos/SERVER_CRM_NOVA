import { Inject, Injectable, Logger } from '@nestjs/common';

import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';

import { CreditoClienteNoEncontradoError } from '../../domain/errors/credito.errors';
import {
  ArchivoEntrante,
  validarArchivosExpediente,
} from '../../domain/policies/archivo-expediente.policy';
import {
  EXPEDIENTE_REPOSITORY,
  ExpedienteRepositoryPort,
} from '../../domain/ports/expediente-repository.port';
import { ExpedienteVista } from '../../domain/read-models/expediente.read-model';
import {
  ArchivoSubido,
  EXPEDIENTE_ALMACEN,
  ExpedienteAlmacenPort,
} from '../ports/expediente-almacen.port';

export type SubirArchivosExpedienteInput = {
  clienteId: number;
  empresaId: number;
  archivos: ArchivoEntrante[];
};

@Injectable()
export class SubirArchivosExpedienteUseCase {
  private readonly logger = new Logger(SubirArchivosExpedienteUseCase.name);

  constructor(
    @Inject(EXPEDIENTE_REPOSITORY)
    private readonly expedientes: ExpedienteRepositoryPort,
    @Inject(EXPEDIENTE_ALMACEN)
    private readonly almacen: ExpedienteAlmacenPort,
    @Inject(UNIDAD_DE_TRABAJO) private readonly unidad: UnidadDeTrabajoPort,
  ) {}

  async execute(input: SubirArchivosExpedienteInput): Promise<ExpedienteVista> {
    const actual = await this.expedientes.findByCliente(input.clienteId);
    if (!actual && !(await this.expedientes.clienteExiste(input.clienteId))) {
      throw new CreditoClienteNoEncontradoError();
    }
    // Se valida todo antes de subir el primer archivo.
    const validados = validarArchivosExpediente(
      input.archivos,
      actual?.archivos.length ?? 0,
    );

    const subidos: ArchivoSubido[] = [];
    try {
      for (const archivo of validados) {
        subidos.push(
          await this.almacen.subir({
            empresaId: input.empresaId,
            clienteId: input.clienteId,
            bytes: archivo.bytes,
            mime: archivo.mime,
            nombreArchivo: archivo.nombreArchivo,
          }),
        );
      }

      await this.unidad.ejecutar(async () => {
        const expedienteId = await this.expedientes.asegurar(input.clienteId);
        await this.expedientes.agregarArchivos(
          expedienteId,
          subidos.map((s, i) => ({
            bucket: s.bucket,
            key: s.key,
            url: s.url,
            mimeType: s.mimeType,
            size: s.size,
            tipo: validados[i].tipo,
            descripcion: validados[i].descripcion,
          })),
        );
      });
    } catch (error) {
      await this.compensar(subidos);
      throw error;
    }

    return (await this.expedientes.findByCliente(input.clienteId))!;
  }

  private async compensar(subidos: ArchivoSubido[]) {
    const resultados = await Promise.allSettled(
      subidos.map((s) => this.almacen.eliminar(s)),
    );
    resultados.forEach((resultado, i) => {
      if (resultado.status === 'rejected') {
        this.logger.error(`Quedó sin borrar un archivo subido (${i + 1}).`);
      }
    });
  }
}
