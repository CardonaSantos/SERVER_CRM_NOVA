import { TipoArchivoExpediente } from '../enums/credito.enum';
import {
  ArchivoEntrante,
  MAXIMO_ARCHIVOS_EXPEDIENTE,
  MAXIMO_ARCHIVOS_POR_ENVIO,
  validarArchivosExpediente,
} from './archivo-expediente.policy';

const entrante = (bytes: number[], nombre = 'a'): ArchivoEntrante => ({
  bytes: Buffer.from(bytes),
  nombreArchivo: nombre,
  tipo: TipoArchivoExpediente.DPI,
  descripcion: null,
});

const JPG = [0xff, 0xd8, 0xff, 0xe0, 0x00];
const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31];

describe('validarArchivosExpediente', () => {
  it('reconoce el tipo por el contenido, no por el nombre', () => {
    const [a, b] = validarArchivosExpediente(
      [entrante(JPG, 'x.pdf'), entrante(PDF, 'y.jpg')],
      0,
    );
    expect(a.mime).toBe('image/jpeg');
    expect(b.mime).toBe('application/pdf');
  });

  it('rechaza lo que no es imagen ni PDF, lo vacío y lo pesado', () => {
    expect(() =>
      validarArchivosExpediente([entrante([1, 2, 3, 4, 5, 6])], 0),
    ).toThrow(expect.objectContaining({ codigo: 'CREDITO_ARCHIVO_INVALIDO' }));
    expect(() => validarArchivosExpediente([entrante([])], 0)).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_ARCHIVO_INVALIDO' }),
    );
    const pesado = {
      ...entrante(JPG),
      bytes: Buffer.alloc(10 * 1024 * 1024 + 1, 0xff),
    };
    expect(() => validarArchivosExpediente([pesado], 0)).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_ARCHIVO_INVALIDO' }),
    );
  });

  it('pone tope por envío y por expediente', () => {
    expect(() => validarArchivosExpediente([], 0)).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_ARCHIVO_INVALIDO' }),
    );
    const muchos = Array.from({ length: MAXIMO_ARCHIVOS_POR_ENVIO + 1 }, () =>
      entrante(JPG),
    );
    expect(() => validarArchivosExpediente(muchos, 0)).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_ARCHIVO_INVALIDO' }),
    );
    expect(() =>
      validarArchivosExpediente([entrante(JPG)], MAXIMO_ARCHIVOS_EXPEDIENTE),
    ).toThrow(expect.objectContaining({ codigo: 'CREDITO_EXPEDIENTE_LLENO' }));
  });
});
