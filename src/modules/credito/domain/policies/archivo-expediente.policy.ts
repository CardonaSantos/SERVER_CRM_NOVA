import { TipoArchivoExpediente } from '../enums/credito.enum';
import {
  CreditoArchivoInvalidoError,
  CreditoExpedienteLlenoError,
} from '../errors/credito.errors';

export const MAXIMO_ARCHIVOS_POR_ENVIO = 10;
export const MAXIMO_ARCHIVOS_EXPEDIENTE = 30;
export const MAXIMO_BYTES_ARCHIVO = 10 * 1024 * 1024;

export type ArchivoEntrante = {
  bytes: Buffer;
  nombreArchivo: string;
  tipo: TipoArchivoExpediente;
  descripcion: string | null;
};

export type ArchivoValidado = ArchivoEntrante & {
  mime: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
};

function empiezaCon(bytes: Buffer, firma: number[], desde = 0): boolean {
  return firma.every((valor, i) => bytes[desde + i] === valor);
}

/** El tipo sale del contenido: el nombre y el tipo declarado no se creen. */
function tipoDeArchivo(bytes: Buffer): ArchivoValidado['mime'] | null {
  if (empiezaCon(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (empiezaCon(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return 'image/png';
  }
  if (
    empiezaCon(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    empiezaCon(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return 'image/webp';
  }
  // "%PDF-"
  if (empiezaCon(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return 'application/pdf';
  }
  return null;
}

/** Valida todo el envío antes de subir el primer archivo. */
export function validarArchivosExpediente(
  archivos: readonly ArchivoEntrante[],
  yaGuardados: number,
): ArchivoValidado[] {
  if (archivos.length === 0) {
    throw new CreditoArchivoInvalidoError('No se enviaron archivos.');
  }
  if (archivos.length > MAXIMO_ARCHIVOS_POR_ENVIO) {
    throw new CreditoArchivoInvalidoError(
      `Se pueden subir hasta ${MAXIMO_ARCHIVOS_POR_ENVIO} archivos a la vez.`,
    );
  }
  if (yaGuardados + archivos.length > MAXIMO_ARCHIVOS_EXPEDIENTE) {
    throw new CreditoExpedienteLlenoError(MAXIMO_ARCHIVOS_EXPEDIENTE);
  }

  return archivos.map((archivo) => {
    if (!archivo.bytes.length) {
      throw new CreditoArchivoInvalidoError('Uno de los archivos está vacío.');
    }
    if (archivo.bytes.length > MAXIMO_BYTES_ARCHIVO) {
      throw new CreditoArchivoInvalidoError(
        'Cada archivo puede pesar hasta 10 MB.',
      );
    }
    const mime = tipoDeArchivo(archivo.bytes);
    if (!mime) {
      throw new CreditoArchivoInvalidoError(
        'Solo se admiten imágenes JPG, PNG o WebP y documentos PDF.',
      );
    }
    return { ...archivo, mime };
  });
}
