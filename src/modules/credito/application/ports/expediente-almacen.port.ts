import { UbicacionArchivo } from '../../domain/read-models/expediente.read-model';

export const EXPEDIENTE_ALMACEN = Symbol('EXPEDIENTE_ALMACEN');

export type SubirArchivoExpedienteInput = {
  empresaId: number;
  clienteId: number;
  bytes: Buffer;
  mime: string;
  nombreArchivo: string;
};

export type ArchivoSubido = UbicacionArchivo & {
  url: string;
  mimeType: string;
  size: number;
};

/** Guarda los archivos del expediente en el almacenamiento. */
export interface ExpedienteAlmacenPort {
  subir(input: SubirArchivoExpedienteInput): Promise<ArchivoSubido>;
  eliminar(ubicacion: UbicacionArchivo): Promise<void>;
}
