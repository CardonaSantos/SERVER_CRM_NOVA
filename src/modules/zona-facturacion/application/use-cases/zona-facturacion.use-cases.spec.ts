import { RelojFijo } from 'src/common/reloj/reloj-fijo';
import { ZonaFacturacionQueryPort } from '../../domain/ports/zona-facturacion-query.port';
import { ZonaFacturacionListItem } from '../../domain/read-models/zona-facturacion-listado.read-model';
import {
  ZonaFacturacionEliminadaError,
  ZonaFacturacionEnUsoError,
  ZonaFacturacionNoEncontradaError,
} from '../../domain/errors/zona-facturacion.errors';
import {
  DATOS_ZONA,
  ZonaFacturacionRepositoryFake,
} from '../../test/fakes/zona-facturacion-repository.fake';
import { ActualizarZonaFacturacionUseCase } from './actualizar-zona-facturacion.use-case';
import { CrearZonaFacturacionUseCase } from './crear-zona-facturacion.use-case';
import { EliminarZonaFacturacionUseCase } from './eliminar-zona-facturacion.use-case';
import { ObtenerZonaFacturacionUseCase } from './obtener-zona-facturacion.use-case';
import { VerificarZonaFacturacionAsignableUseCase } from './verificar-zona-facturacion-asignable.use-case';
import { ConfigurarCorteZonaFacturacionUseCase } from './configurar-corte-zona-facturacion.use-case';
import { ReautenticacionOperadorPort } from '../ports/reautenticacion-operador.port';
import { ModoCorteZona } from '../../domain/enums/modo-corte-zona.enum';
import { ZonaFacturacionModoCorteNoPermitidoError } from '../../domain/errors/zona-facturacion.errors';

const AHORA = new Date('2026-11-26T18:00:00Z');

describe('Casos de uso de zonas de facturación', () => {
  let zonas: ZonaFacturacionRepositoryFake;
  let reloj: RelojFijo;
  let confirmaciones: [number, string][];
  const reautenticacion: ReautenticacionOperadorPort = {
    confirmar: (usuarioId, contrasena) => {
      confirmaciones.push([usuarioId, contrasena]);
      return contrasena === 'correcta'
        ? Promise.resolve()
        : Promise.reject(new Error('credenciales'));
    },
  };

  beforeEach(() => {
    zonas = new ZonaFacturacionRepositoryFake();
    reloj = new RelojFijo(AHORA);
    confirmaciones = [];
  });

  it('crea una zona', async () => {
    const zona = await new CrearZonaFacturacionUseCase(zonas, reloj).execute(
      DATOS_ZONA,
    );

    expect(zona.id).toBe(1);
    expect(zonas.filas.get(1)).toMatchObject({
      nombre: DATOS_ZONA.nombre,
      creadoEn: AHORA,
    });
  });

  describe('obtener una', () => {
    const consulta = (zona: ZonaFacturacionListItem | null) =>
      ({ findById: () => Promise.resolve(zona) }) as Pick<
        ZonaFacturacionQueryPort,
        'findById'
      > as ZonaFacturacionQueryPort;

    it('devuelve la zona con sus contadores', async () => {
      const zona = {
        id: 4,
        clientes: 2,
        facturas: 9,
      } as ZonaFacturacionListItem;

      await expect(
        new ObtenerZonaFacturacionUseCase(consulta(zona)).execute(4),
      ).resolves.toBe(zona);
    });

    it('responde no encontrada si no existe o está eliminada', async () => {
      await expect(
        new ObtenerZonaFacturacionUseCase(consulta(null)).execute(99),
      ).rejects.toThrow(ZonaFacturacionNoEncontradaError);
    });
  });

  describe('actualizar', () => {
    const caso = () => new ActualizarZonaFacturacionUseCase(zonas, reloj);

    it('guarda solo lo que llega', async () => {
      const id = zonas.sembrar();

      await caso().execute({ zonaId: id, cambios: { diaPago: 25 } });

      expect(zonas.filas.get(id)).toMatchObject({
        nombre: DATOS_ZONA.nombre,
        diaPago: 25,
        actualizadoEn: AHORA,
      });
    });

    it('rechaza una zona inexistente o eliminada', async () => {
      const id = zonas.sembrar({ eliminadoEn: AHORA });

      await expect(caso().execute({ zonaId: 99, cambios: {} })).rejects.toThrow(
        ZonaFacturacionNoEncontradaError,
      );
      await expect(
        caso().execute({ zonaId: id, cambios: { diaPago: 2 } }),
      ).rejects.toThrow(ZonaFacturacionEliminadaError);
    });
  });

  describe('configurar el corte', () => {
    const caso = (plantillasCorteConfiguradas = true) =>
      new ConfigurarCorteZonaFacturacionUseCase(
        zonas,
        { plantillasCorteConfiguradas },
        reautenticacion,
        reloj,
      );

    it('guarda el modo y quién lo cambió, sin tocar el resto', async () => {
      const id = zonas.sembrar();

      const zona = await caso().execute({
        zonaId: id,
        usuarioId: 7,
        contrasenaActual: 'correcta',
        cambios: { modoCorte: ModoCorteZona.SOLO_LISTA },
      });

      expect(zona.modoCorte).toBe(ModoCorteZona.SOLO_LISTA);
      expect(zonas.filas.get(id)).toMatchObject({
        nombre: DATOS_ZONA.nombre,
        modoCorte: ModoCorteZona.SOLO_LISTA,
        corteConfiguradoPorId: 7,
        corteConfiguradoEn: AHORA,
        modoCorteDesde: AHORA,
      });
    });

    it('sin la contraseña correcta no cambia nada', async () => {
      const id = zonas.sembrar();

      await expect(
        caso().execute({
          zonaId: id,
          usuarioId: 7,
          contrasenaActual: 'equivocada',
          cambios: { modoCorte: ModoCorteZona.SOLO_LISTA },
        }),
      ).rejects.toThrow('credenciales');

      expect(confirmaciones).toEqual([[7, 'equivocada']]);
      expect(zonas.filas.get(id)!.modoCorte).toBe(ModoCorteZona.DESACTIVADO);
      expect(zonas.filas.get(id)!.corteConfiguradoPorId).toBeNull();
    });

    it('sin plantillas configuradas no pasa a con aprobación', async () => {
      const id = zonas.sembrar({
        modoCorte: ModoCorteZona.SOLO_LISTA,
        modoCorteDesde: new Date('2026-09-01T16:00:00Z'),
      });

      await expect(
        caso(false).execute({
          zonaId: id,
          usuarioId: 7,
          contrasenaActual: 'correcta',
          cambios: { modoCorte: ModoCorteZona.CON_APROBACION },
        }),
      ).rejects.toThrow(ZonaFacturacionModoCorteNoPermitidoError);
      expect(zonas.filas.get(id)!.modoCorte).toBe(ModoCorteZona.SOLO_LISTA);
    });

    it('rechaza una zona inexistente', async () => {
      await expect(
        caso().execute({
          zonaId: 99,
          usuarioId: 7,
          contrasenaActual: 'correcta',
          cambios: {},
        }),
      ).rejects.toThrow(ZonaFacturacionNoEncontradaError);
    });
  });

  describe('eliminar', () => {
    const caso = () => new EliminarZonaFacturacionUseCase(zonas, reloj);

    it('marca la zona vacía sin borrarla', async () => {
      const id = zonas.sembrar();

      await expect(
        caso().execute({ zonaId: id, usuarioId: 7 }),
      ).resolves.toEqual({ zonaId: id, eliminadoEn: AHORA });
      expect(zonas.filas.get(id)).toMatchObject({
        eliminadoEn: AHORA,
        eliminadoPorId: 7,
      });
    });

    it.each([
      { clientes: 1, facturas: 0 },
      { clientes: 0, facturas: 3 },
    ])('la bloquea si tiene uso %p', async (uso) => {
      const id = zonas.sembrar();
      zonas.usos.set(id, uso);

      await expect(
        caso().execute({ zonaId: id, usuarioId: 7 }),
      ).rejects.toThrow(ZonaFacturacionEnUsoError);
      expect(zonas.filas.get(id)!.eliminadoEn).toBeNull();
    });

    it('rechaza una zona inexistente o ya eliminada', async () => {
      const id = zonas.sembrar({ eliminadoEn: AHORA });

      await expect(
        caso().execute({ zonaId: 99, usuarioId: 7 }),
      ).rejects.toThrow(ZonaFacturacionNoEncontradaError);
      await expect(
        caso().execute({ zonaId: id, usuarioId: 7 }),
      ).rejects.toThrow(ZonaFacturacionEliminadaError);
    });
  });

  it('solo una zona activa admite clientes', async () => {
    const caso = new VerificarZonaFacturacionAsignableUseCase(zonas);
    const activa = zonas.sembrar();
    const eliminada = zonas.sembrar({ eliminadoEn: AHORA });

    await expect(caso.execute(activa)).resolves.toBeUndefined();
    expect(zonas.bloqueadas).toEqual([activa]);
    await expect(caso.execute(eliminada)).rejects.toThrow(
      ZonaFacturacionEliminadaError,
    );
    await expect(caso.execute(99)).rejects.toThrow(
      ZonaFacturacionNoEncontradaError,
    );
  });
});
