import { RelojFijo } from 'src/common/reloj/reloj-fijo';
import { UnidadDeTrabajoEnMemoria } from 'src/common/transaccion/unidad-de-trabajo-en-memoria';
import { EstadoInstalacionCliente } from '../../domain/enums/estado-instalacion-cliente.enum';
import { ClienteInstalacionEstadoInvalidoError } from '../../domain/errors/cliente-instalacion.errors';
import { ClienteInstalacionRepositoryFake } from '../../test/fakes/cliente-instalacion-repository.fake';
import { AnularClienteInstalacionUseCase } from './anular-cliente-instalacion.use-case';
import { EliminarClienteInstalacionUseCase } from './eliminar-cliente-instalacion.use-case';

describe('Anular y eliminar instalaciones', () => {
  const instalaciones = new ClienteInstalacionRepositoryFake();
  const limpieza = {
    liberarPppoeSinProvisionar: jest.fn(async () => 'NO_APLICA' as const),
    devolverClienteSinInstalacion: jest.fn(async () => false),
    bloqueosEliminacion: jest.fn(async (): Promise<string[]> => []),
    eliminar: jest.fn(async () => undefined),
  };
  const deps = [
    instalaciones,
    limpieza,
    { confirmar: jest.fn(async () => undefined) },
    new UnidadDeTrabajoEnMemoria(),
    new RelojFijo(new Date('2026-12-15T15:00:00.000Z')),
  ] as const;
  const anular = new AnularClienteInstalacionUseCase(...deps);
  const eliminar = new EliminarClienteInstalacionUseCase(...deps);
  const base = { operadorId: 3, contrasenaActual: 'x' };

  it('anula una completada y conserva su fecha de finalización', async () => {
    const fechaFinalizacion = new Date('2026-12-10T15:00:00.000Z');
    const { id } = instalaciones.sembrar(EstadoInstalacionCliente.COMPLETADA, {
      fechaFinalizacion,
    });

    const r = await anular.execute({ ...base, id: id!, motivo: 'Error' });

    expect(r).toMatchObject({
      estado: EstadoInstalacionCliente.CANCELADA,
      fechaFinalizacion,
    });
  });

  it('no elimina una completada ni una con gastos', async () => {
    const completada = instalaciones.sembrar(
      EstadoInstalacionCliente.COMPLETADA,
    );
    await expect(
      eliminar.execute({ ...base, id: completada.id! }),
    ).rejects.toThrow(ClienteInstalacionEstadoInvalidoError);

    limpieza.bloqueosEliminacion.mockResolvedValueOnce(['gastos registrados']);
    const conGastos = instalaciones.sembrar();
    await expect(
      eliminar.execute({ ...base, id: conGastos.id! }),
    ).rejects.toThrow('gastos registrados');
    expect(limpieza.eliminar).not.toHaveBeenCalled();
  });
});
