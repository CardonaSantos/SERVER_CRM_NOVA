import { TipoHistorial } from '../../domain/enums/tipo-historial.enum';
import {
  HistorialDemasiadoGrandeError,
  HistorialFiltroInvalidoError,
  HistorialUsuarioNoEncontradoError,
} from '../../domain/errors/usuario-historial.errors';
import { FiltrosHistorial } from '../../domain/read-models/historial.read-model';
import {
  HistorialHojaFake,
  HistorialQueryFake,
} from '../../test/fakes/historial.fake';
import {
  ExportarHistorialUsuarioUseCase,
  MAXIMO_FILAS_EXPORTADAS,
} from './exportar-historial-usuario.use-case';
import { ListarHistorialUsuarioUseCase } from './listar-historial-usuario.use-case';
import { ObtenerResumenHistorialUseCase } from './obtener-resumen-historial.use-case';

const filtros = (
  cambios: Partial<FiltrosHistorial> = {},
): FiltrosHistorial => ({
  usuarioId: 7,
  desde: null,
  hasta: null,
  participacion: null,
  resueltos: false,
  sortDir: 'desc',
  ...cambios,
});

const AL_REVES = { desde: '2026-12-31', hasta: '2026-12-01' };

describe('Historial de un usuario', () => {
  let consultas: HistorialQueryFake;
  let hoja: HistorialHojaFake;

  beforeEach(() => {
    consultas = new HistorialQueryFake();
    consultas.usuarios.add(7);
    hoja = new HistorialHojaFake();
  });

  const listar = () => new ListarHistorialUsuarioUseCase(consultas);
  const exportar = () => new ExportarHistorialUsuarioUseCase(consultas, hoja);
  const resumir = () => new ObtenerResumenHistorialUseCase(consultas);

  it('lista con la paginación por defecto', async () => {
    await listar().execute({ tipo: TipoHistorial.TICKETS, filtros: filtros() });

    expect(consultas.pedidos[0].paginacion).toEqual({ page: 1, limit: 10 });
  });

  it('exporta los mismos filtros en una sola tanda', async () => {
    await exportar().execute({ tipo: TipoHistorial.PAGOS, filtros: filtros() });

    expect(consultas.pedidos[0].paginacion).toEqual({
      page: 1,
      limit: MAXIMO_FILAS_EXPORTADAS,
    });
    expect(hoja.generadas).toEqual([{ tipo: TipoHistorial.PAGOS, filas: 0 }]);
  });

  it('no genera un archivo recortado: pide acotar las fechas', async () => {
    consultas.total = MAXIMO_FILAS_EXPORTADAS + 1;

    await expect(
      exportar().execute({ tipo: TipoHistorial.PAGOS, filtros: filtros() }),
    ).rejects.toBeInstanceOf(HistorialDemasiadoGrandeError);
    expect(hoja.generadas).toEqual([]);
  });

  it('entrega el resumen del usuario pedido', async () => {
    await expect(
      resumir().execute({ usuarioId: 7, desde: null, hasta: null }),
    ).resolves.toMatchObject({ ticketsResueltos: 7 });
  });

  it('responde que no existe un usuario desconocido', async () => {
    const tipo = TipoHistorial.TICKETS;
    const ajeno = filtros({ usuarioId: 99 });

    for (const pedir of [
      () => listar().execute({ tipo, filtros: ajeno }),
      () => exportar().execute({ tipo, filtros: ajeno }),
      () => resumir().execute({ usuarioId: 99, desde: null, hasta: null }),
    ]) {
      await expect(pedir()).rejects.toBeInstanceOf(
        HistorialUsuarioNoEncontradoError,
      );
    }
  });

  it('rechaza un periodo al revés sin consultar', async () => {
    const tipo = TipoHistorial.TICKETS;

    for (const pedir of [
      () => listar().execute({ tipo, filtros: filtros(AL_REVES) }),
      () => exportar().execute({ tipo, filtros: filtros(AL_REVES) }),
      () => resumir().execute({ usuarioId: 7, ...AL_REVES }),
    ]) {
      await expect(pedir()).rejects.toBeInstanceOf(
        HistorialFiltroInvalidoError,
      );
    }
    expect(consultas.pedidos).toEqual([]);
  });
});
