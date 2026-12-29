import { ClienteNoEncontradoError } from '../../domain/errors/cliente.errors';
import { ClienteRepositoryFake } from '../../test/fakes/cliente-repository.fake';
import { CambiarPlanClienteUseCase } from './cambiar-plan-cliente.use-case';

describe('CambiarPlanClienteUseCase', () => {
  let clientes: ClienteRepositoryFake;
  let cambiarPlan: CambiarPlanClienteUseCase;

  beforeEach(() => {
    clientes = new ClienteRepositoryFake();
    cambiarPlan = new CambiarPlanClienteUseCase(clientes);
  });

  it('anota el plan nuevo sin tocar lo demás', async () => {
    const antes = clientes.sembrar({ servicioInternetId: 3 });

    await cambiarPlan.execute({ clienteId: 7, servicioInternetId: 4 });

    expect(clientes.filas.get(7)).toEqual({
      ...antes,
      servicioInternetId: 4,
    });
  });

  it('rechaza un cliente que no existe o está eliminado', async () => {
    await expect(
      cambiarPlan.execute({ clienteId: 7, servicioInternetId: 4 }),
    ).rejects.toBeInstanceOf(ClienteNoEncontradoError);

    clientes.sembrar({ isEliminado: true, eliminadoEn: new Date(0) });

    await expect(
      cambiarPlan.execute({ clienteId: 7, servicioInternetId: 4 }),
    ).rejects.toBeInstanceOf(ClienteNoEncontradoError);
  });
});
