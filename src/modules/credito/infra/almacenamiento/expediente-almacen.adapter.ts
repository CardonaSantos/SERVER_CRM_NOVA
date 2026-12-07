import { Inject, Injectable } from '@nestjs/common';

import {
  ALMACENAMIENTO_MEDIA,
  AlmacenamientoMediaFacadePort,
} from 'src/modules/almacenamiento-media/public/almacenamiento-media.facade.port';

import {
  ArchivoSubido,
  ExpedienteAlmacenPort,
  SubirArchivoExpedienteInput,
} from '../../application/ports/expediente-almacen.port';
import { UbicacionArchivo } from '../../domain/read-models/expediente.read-model';

@Injectable()
export class ExpedienteAlmacenAdapter implements ExpedienteAlmacenPort {
  constructor(
    @Inject(ALMACENAMIENTO_MEDIA)
    private readonly almacenamiento: AlmacenamientoMediaFacadePort,
  ) {}

  async subir(input: SubirArchivoExpedienteInput): Promise<ArchivoSubido> {
    const subido = await this.almacenamiento.subirArchivo({
      empresaId: input.empresaId,
      clienteId: input.clienteId,
      buffer: input.bytes,
      mime: input.mime,
      fileName: input.nombreArchivo,
      basePrefix: 'crm',
    });
    return {
      bucket: subido.bucket,
      key: subido.key,
      url: subido.cdnUrl,
      mimeType: subido.mimeType,
      size: subido.size ?? input.bytes.length,
    };
  }

  eliminar(ubicacion: UbicacionArchivo): Promise<void> {
    return this.almacenamiento.eliminarArchivo(ubicacion);
  }
}
