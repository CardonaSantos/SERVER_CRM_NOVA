import { crearResultadoPaginado } from 'src/common/hexagonal/paginacion';
import { RelojFijo } from 'src/common/reloj/reloj-fijo';
import { UnidadDeTrabajoEnMemoria } from 'src/common/transaccion/unidad-de-trabajo-en-memoria';
import { EstadoOperativoCliente } from '../../domain/enums/estado-operativo-cliente.enum';
import { TipoCambioCliente } from '../../domain/enums/tipo-cambio-cliente.enum';
import {
  ClienteDatosInvalidosError,
  ClienteEliminadoError,
  ClienteExclusionCorteError,
  ClienteNoEncontradoError,
} from '../../domain/errors/cliente.errors';
import { ClienteHistorialQueryPort } from '../../domain/ports/cliente-historial-query.port';
import { ClienteRepositoryFake } from '../../test/fakes/cliente-repository.fake';
import { ExcluirClienteCorteUseCase } from './excluir-cliente-corte.use-case';
import { ListarHistorialEstadoClienteUseCase } from './listar-historial-estado-cliente.use-case';
import { QuitarExclusionCorteClienteUseCase } from './quitar-exclusion-corte-cliente.use-case';

const AHORA = new Date('2026-11-30T18:00:00.000Z');
const OPERADOR = 4;

describe('Exclusión del corte y historial de estados', () => {
  let clientes: ClienteRepositoryFake;
  let excluir: ExcluirClienteCorteUseCase;
  let quitar: QuitarExclusionCorteClienteUseCase;

  beforeEach(() => {
    clientes = new ClienteRepositoryFake();
    const unidad = new UnidadDeTrabajoEnMemoria();
    excluir = new ExcluirClienteCorteUseCase(
      clientes,
      unidad,
      new RelojFijo(AHORA),
    );
    quitar = new QuitarExclusionCorteClienteUseCase(clientes, unidad);
  });

  const pedido = (motivo = '  Arreglo de pago con la oficina  ') => ({
    clienteId: 7,
    usuarioId: OPERADOR,
    empresaId: 1,
    motivo,
  });

  it('excluye con motivo, quién y cuándo, y lo anota en el historial', async () => {
    clientes.sembrar();

    const r = await excluir.execute(pedido());

    expect(r).toEqual({
      clienteId: 7,
      excluido: true,
      motivo: 'Arreglo de pago con la oficina',
      excluidoPorId: OPERADOR,
      excluidoEn: AHORA,
    });
    expect(clientes.filas.get(7)).toMatchObject({
      excluirCorteAutomatico: true,
      motivoExclusionCorte: 'Arreglo de pago con la oficina',
      excluidoCortePorId: OPERADOR,
      excluidoCorteEn: AHORA,
      estadoCliente: EstadoOperativoCliente.ACTIVO,
    });
    expect(clientes.historial).toEqual([
      expect.objectContaining({
        tipoCambio: TipoCambioCliente.EXCLUSION_CORTE,
        motivo: 'Arreglo de pago con la oficina',
        cambiadoPorId: OPERADOR,
      }),
    ]);
  });

  it('quitar la exclusión limpia la marca y deja el motivo anterior en el historial', async () => {
    clientes.sembrar();
    await excluir.execute(pedido());

    const r = await quitar.execute({
      clienteId: 7,
      usuarioId: OPERADOR,
      empresaId: 1,
    });

    expect(r).toMatchObject({ excluido: false, motivo: null });
    expect(clientes.filas.get(7)).toMatchObject({
      excluirCorteAutomatico: false,
      motivoExclusionCorte: null,
      excluidoCortePorId: null,
      excluidoCorteEn: null,
    });
    expect(clientes.historial[1]).toMatchObject({
      tipoCambio: TipoCambioCliente.FIN_EXCLUSION_CORTE,
      descripcion: expect.stringContaining('Arreglo de pago con la oficina'),
    });
  });

  it('no excluye dos veces ni quita lo que no está', async () => {
    clientes.sembrar();

    await expect(
      quitar.execute({ clienteId: 7, usuarioId: OPERADOR, empresaId: 1 }),
    ).rejects.toBeInstanceOf(ClienteExclusionCorteError);
    await excluir.execute(pedido());
    await expect(excluir.execute(pedido())).rejects.toBeInstanceOf(
      ClienteExclusionCorteError,
    );
    expect(clientes.historial).toHaveLength(1);
  });

  it('exige un motivo de 5 a 500 caracteres', async () => {
    clientes.sembrar();

    await expect(excluir.execute(pedido('  ok  '))).rejects.toBeInstanceOf(
      ClienteDatosInvalidosError,
    );
    await expect(
      excluir.execute(pedido('x'.repeat(501))),
    ).rejects.toBeInstanceOf(ClienteDatosInvalidosError);
  });

  it('no aplica a un cliente eliminado o inexistente', async () => {
    clientes.sembrar({ isEliminado: true });

    await expect(excluir.execute(pedido())).rejects.toBeInstanceOf(
      ClienteEliminadoError,
    );
    await expect(
      excluir.execute({ ...pedido(), clienteId: 99 }),
    ).rejects.toBeInstanceOf(ClienteNoEncontradoError);
  });

  it('el historial pasa filtros y página, y exige que el cliente exista', async () => {
    clientes.sembrar({ isEliminado: true });
    const pedidos: unknown[] = [];
    const consulta: ClienteHistorialQueryPort = {
      findMany: (clienteId, filtros, paginacion) => {
        pedidos.push({ clienteId, filtros, paginacion });
        return Promise.resolve(crearResultadoPaginado([], 0, paginacion));
      },
    };
    const listar = new ListarHistorialEstadoClienteUseCase(clientes, consulta);

    await listar.execute({
      clienteId: 7,
      tipos: [TipoCambioCliente.EXCLUSION_CORTE],
      page: 2,
    });

    expect(pedidos).toEqual([
      {
        clienteId: 7,
        filtros: { tipos: [TipoCambioCliente.EXCLUSION_CORTE] },
        paginacion: { page: 2, limit: 10 },
      },
    ]);
    await expect(listar.execute({ clienteId: 99 })).rejects.toBeInstanceOf(
      ClienteNoEncontradoError,
    );
  });
});
