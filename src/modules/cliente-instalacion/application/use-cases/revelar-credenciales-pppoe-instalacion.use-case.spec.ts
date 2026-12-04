import { PppoeClienteCuentaFacadePort } from 'src/modules/pppoe-cliente-cuenta/public/pppoe-cliente-cuenta.facade.port';
import { ClienteInstalacionProhibidaError } from '../../domain/errors/cliente-instalacion.errors';
import { ClienteInstalacionRepositoryPort } from '../../domain/ports/cliente-instalacion-repository.port';
import { RevelarCredencialesPppoeInstalacionUseCase } from './revelar-credenciales-pppoe-instalacion.use-case';

describe('RevelarCredencialesPppoeInstalacionUseCase', () => {
  let consultas: number;

  const useCase = (asignada: boolean) =>
    new RevelarCredencialesPppoeInstalacionUseCase(
      {
        consultarCredencialesInstalacion: () => {
          consultas++;
          return Promise.resolve({ instalacionId: 100, credenciales: [] });
        },
      } as unknown as PppoeClienteCuentaFacadePort,
      {
        findByIdAssignedToTechnician: () =>
          Promise.resolve(asignada ? {} : null),
      } as unknown as ClienteInstalacionRepositoryPort,
    );

  const input = (soloSiEstaAsignado: boolean) => ({
    instalacionId: 100,
    operadorId: 3,
    soloSiEstaAsignado,
  });

  beforeEach(() => (consultas = 0));

  it('un técnico no asignado no llega a las credenciales', async () => {
    await expect(useCase(false).execute(input(true))).rejects.toThrow(
      ClienteInstalacionProhibidaError,
    );
    expect(consultas).toBe(0);
  });

  it('el técnico asignado y oficina sí', async () => {
    await useCase(true).execute(input(true));
    await useCase(false).execute(input(false));
    expect(consultas).toBe(2);
  });
});
