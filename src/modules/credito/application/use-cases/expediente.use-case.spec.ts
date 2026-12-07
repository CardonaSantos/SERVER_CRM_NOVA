import { UnidadDeTrabajoEnMemoria } from 'src/common/transaccion/unidad-de-trabajo-en-memoria';

import { TipoArchivoExpediente } from '../../domain/enums/credito.enum';
import { ExpedienteRepositoryPort } from '../../domain/ports/expediente-repository.port';
import { ExpedienteAlmacenPort } from '../ports/expediente-almacen.port';
import { EliminarExpedienteUseCase } from './eliminar-expediente.use-case';
import { GuardarExpedienteUseCase } from './guardar-expediente.use-case';
import { ObtenerExpedienteUseCase } from './obtener-expediente.use-case';
import { SubirArchivosExpedienteUseCase } from './subir-archivos-expediente.use-case';

const vacio = {
  id: 1,
  clienteId: 5,
  fuenteIngresos: null,
  tieneDeudas: null,
  detalleDeudas: null,
  referencias: [],
  archivos: [],
  creadoEn: new Date(),
  actualizadoEn: new Date(),
};

function repo(
  parcial: Partial<jest.Mocked<ExpedienteRepositoryPort>> = {},
): jest.Mocked<ExpedienteRepositoryPort> {
  return {
    clienteExiste: jest.fn().mockResolvedValue(true),
    findByCliente: jest.fn().mockResolvedValue(vacio),
    guardarDatos: jest.fn().mockResolvedValue(1),
    asegurar: jest.fn().mockResolvedValue(1),
    contarArchivos: jest.fn().mockResolvedValue(0),
    agregarArchivos: jest.fn().mockResolvedValue(undefined),
    findArchivo: jest.fn(),
    eliminarArchivo: jest.fn().mockResolvedValue(undefined),
    eliminar: jest.fn(),
    ...parcial,
  } as jest.Mocked<ExpedienteRepositoryPort>;
}

function almacen(): jest.Mocked<ExpedienteAlmacenPort> {
  let n = 0;
  return {
    subir: jest.fn().mockImplementation(() =>
      Promise.resolve({
        bucket: 'b',
        key: `k${++n}`,
        url: `https://cdn/k${n}`,
        mimeType: 'image/jpeg',
        size: 5,
      }),
    ),
    eliminar: jest.fn().mockResolvedValue(undefined),
  };
}

const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);
const archivo = (tipo = TipoArchivoExpediente.DPI) => ({
  bytes: jpg,
  nombreArchivo: 'f.jpg',
  tipo,
  descripcion: null,
});

describe('expediente del cliente', () => {
  it('sin expediente devuelve null; sin cliente, 404', async () => {
    const sin = repo({ findByCliente: jest.fn().mockResolvedValue(null) });
    await expect(
      new ObtenerExpedienteUseCase(sin).execute(5),
    ).resolves.toBeNull();

    const noHay = repo({
      findByCliente: jest.fn().mockResolvedValue(null),
      clienteExiste: jest.fn().mockResolvedValue(false),
    });
    await expect(
      new ObtenerExpedienteUseCase(noHay).execute(5),
    ).rejects.toMatchObject({
      codigo: 'CREDITO_CLIENTE_NO_ENCONTRADO',
    });
  });

  it('guardar: si no tiene deudas no guarda el detalle', async () => {
    const r = repo();
    await new GuardarExpedienteUseCase(
      r,
      new UnidadDeTrabajoEnMemoria(),
    ).execute(5, {
      fuenteIngresos: 'Tienda',
      tieneDeudas: false,
      detalleDeudas: 'algo',
      referencias: [],
    });
    expect(r.guardarDatos).toHaveBeenCalledWith(
      5,
      expect.objectContaining({ detalleDeudas: null }),
    );
  });

  it('subir: guarda la fila de cada archivo con su tipo y compensa si la base falla', async () => {
    const r = repo();
    const a = almacen();
    await new SubirArchivosExpedienteUseCase(
      r,
      a,
      new UnidadDeTrabajoEnMemoria(),
    ).execute({
      clienteId: 5,
      empresaId: 1,
      archivos: [archivo(), archivo(TipoArchivoExpediente.CASA)],
    });
    expect(r.agregarArchivos).toHaveBeenCalledWith(1, [
      expect.objectContaining({ tipo: 'DPI', key: 'k1' }),
      expect.objectContaining({ tipo: 'CASA', key: 'k2' }),
    ]);

    const falla = repo({
      agregarArchivos: jest.fn().mockRejectedValue(new Error('base caída')),
    });
    const a2 = almacen();
    await expect(
      new SubirArchivosExpedienteUseCase(
        falla,
        a2,
        new UnidadDeTrabajoEnMemoria(),
      ).execute({ clienteId: 5, empresaId: 1, archivos: [archivo()] }),
    ).rejects.toThrow('base caída');
    expect(a2.eliminar).toHaveBeenCalledTimes(1);
  });

  it('subir: un archivo inválido no sube nada', async () => {
    const a = almacen();
    await expect(
      new SubirArchivosExpedienteUseCase(
        repo(),
        a,
        new UnidadDeTrabajoEnMemoria(),
      ).execute({
        clienteId: 5,
        empresaId: 1,
        archivos: [{ ...archivo(), bytes: Buffer.from([1, 2, 3]) }],
      }),
    ).rejects.toMatchObject({ codigo: 'CREDITO_ARCHIVO_INVALIDO' });
    expect(a.subir).not.toHaveBeenCalled();
  });

  it('eliminar: primero la base y luego el almacenamiento; un archivo ajeno es 404', async () => {
    const ubicacion = { bucket: 'b', key: 'k' };
    const r = repo({ findArchivo: jest.fn().mockResolvedValue(ubicacion) });
    const a = almacen();
    const uc = new EliminarExpedienteUseCase(
      r,
      a,
      new UnidadDeTrabajoEnMemoria(),
    );
    await uc.eliminarArchivo(5, 9);
    expect(r.eliminarArchivo).toHaveBeenCalledWith(9);
    expect(a.eliminar).toHaveBeenCalledWith(ubicacion);

    const ajeno = repo({ findArchivo: jest.fn().mockResolvedValue(null) });
    await expect(
      new EliminarExpedienteUseCase(
        ajeno,
        a,
        new UnidadDeTrabajoEnMemoria(),
      ).eliminarArchivo(5, 9),
    ).rejects.toMatchObject({ codigo: 'CREDITO_ARCHIVO_NO_ENCONTRADO' });
  });

  it('eliminar el expediente borra los archivos del almacenamiento; si no hay, 404', async () => {
    const r = repo({
      eliminar: jest
        .fn()
        .mockResolvedValueOnce([
          { bucket: 'b', key: 'k1' },
          { bucket: 'b', key: 'k2' },
        ])
        .mockResolvedValueOnce(null),
    });
    const a = almacen();
    const uc = new EliminarExpedienteUseCase(
      r,
      a,
      new UnidadDeTrabajoEnMemoria(),
    );
    await uc.eliminarExpediente(5);
    expect(a.eliminar).toHaveBeenCalledTimes(2);
    await expect(uc.eliminarExpediente(5)).rejects.toMatchObject({
      codigo: 'CREDITO_EXPEDIENTE_NO_ENCONTRADO',
    });
  });
});
