import { UnidadDeTrabajoEnMemoria } from 'src/common/transaccion/unidad-de-trabajo-en-memoria';

import { FrecuenciaPago } from '../../domain/enums/credito.enum';
import { CreditoRepositoryPort } from '../../domain/ports/credito-repository.port';
import { CrearCreditoUseCase } from './crear-credito.use-case';

const repo = (existe = true) =>
  ({
    clienteExiste: jest.fn().mockResolvedValue(existe),
    crear: jest.fn().mockResolvedValue(42),
  }) as jest.Mocked<CreditoRepositoryPort>;

const input = {
  clienteId: 5,
  montoCapital: 1000,
  interesPorcentaje: 10,
  frecuencia: FrecuenciaPago.MENSUAL,
  plazoCuotas: 2,
  fechaInicio: '2027-01-10',
  usuarioId: 9,
};

describe('CrearCreditoUseCase', () => {
  it('crea el crédito con el plan calculado y quien lo registra', async () => {
    const r = repo();
    const unidad = new UnidadDeTrabajoEnMemoria();

    await expect(
      new CrearCreditoUseCase(r, unidad).execute(input),
    ).resolves.toBe(42);

    expect(r.crear).toHaveBeenCalledWith(
      expect.objectContaining({
        clienteId: 5,
        creadoPorId: 9,
        interesMoraPorcentaje: 0,
        interesTipo: 'FIJO',
        origenCredito: 'USUARIO',
        plan: expect.objectContaining({
          montoTotalCent: 110000,
          plazoCuotas: 2,
        }),
      }),
    );
    expect(unidad.aperturas).toHaveLength(1);
  });

  it('un cliente que no existe no crea nada', async () => {
    const r = repo(false);
    await expect(
      new CrearCreditoUseCase(r, new UnidadDeTrabajoEnMemoria()).execute(input),
    ).rejects.toMatchObject({ codigo: 'CREDITO_CLIENTE_NO_ENCONTRADO' });
    expect(r.crear).not.toHaveBeenCalled();
  });

  it('un plan inválido falla antes de tocar la base', async () => {
    const r = repo();
    await expect(
      new CrearCreditoUseCase(r, new UnidadDeTrabajoEnMemoria()).execute({
        ...input,
        plazoCuotas: 0,
      }),
    ).rejects.toMatchObject({ codigo: 'CREDITO_PLAN_INVALIDO' });
    expect(r.clienteExiste).not.toHaveBeenCalled();
  });
});
