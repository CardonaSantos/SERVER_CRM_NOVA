import { RelojFijo } from 'src/common/reloj/reloj-fijo';
import { UnidadDeTrabajoEnMemoria } from 'src/common/transaccion/unidad-de-trabajo-en-memoria';

import { CreditoCobroEntity } from '../../domain/entities/credito-cobro.entity';
import { EstadoCredito, EstadoCuota } from '../../domain/enums/credito.enum';
import { CreditoCobroRepositoryPort } from '../../domain/ports/credito-cobro-repository.port';
import { EliminarPagoCreditoUseCase } from './eliminar-pago-credito.use-case';
import { PagarMoraCreditoUseCase } from './pagar-mora-credito.use-case';
import { RegistrarPagoCreditoUseCase } from './registrar-pago-credito.use-case';

const reloj = () => new RelojFijo(new Date('2027-03-10T18:00:00.000Z'));

function repo(
  parcial: Partial<CreditoCobroRepositoryPort> = {},
): jest.Mocked<CreditoCobroRepositoryPort> {
  const credito = CreditoCobroEntity.rehidratar({
    id: 1,
    estado: EstadoCredito.ACTIVO,
    cuotas: [
      {
        id: 10,
        numeroCuota: 1,
        venceDia: '2027-04-10',
        totalCent: 10000,
        pagadoCent: 0,
        estado: EstadoCuota.PENDIENTE,
        moras: [],
      },
    ],
  });
  return {
    bloquear: jest.fn().mockResolvedValue(undefined),
    findById: jest.fn().mockResolvedValue(credito),
    findPago: jest.fn(),
    findCreditoDeMora: jest.fn(),
    crearPago: jest.fn().mockResolvedValue(55),
    eliminarPago: jest.fn().mockResolvedValue(undefined),
    marcarMoraPagada: jest.fn().mockResolvedValue(undefined),
    guardarCambio: jest.fn().mockResolvedValue(undefined),
    ...parcial,
  } as jest.Mocked<CreditoCobroRepositoryPort>;
}

describe('cobros de crédito', () => {
  it('registra el pago bajo bloqueo, guarda quién cobró y devuelve el saldo', async () => {
    const r = repo();
    const unidad = new UnidadDeTrabajoEnMemoria();
    const r2 = await new RegistrarPagoCreditoUseCase(
      r,
      unidad,
      reloj(),
    ).execute({
      creditoId: 1,
      cuotaId: 10,
      monto: 25.5,
      metodoPago: 'EFECTIVO',
      usuarioId: 8,
    });

    expect(r.bloquear).toHaveBeenCalledWith(1);
    expect(r.crearPago).toHaveBeenCalledWith(
      expect.objectContaining({
        montoCent: 2550,
        registradoPorId: 8,
        fechaPago: new Date('2027-03-10T18:00:00.000Z'),
      }),
    );
    expect(r2).toMatchObject({
      pagoId: 55,
      montoAplicado: 25.5,
      cuota: { montoPagado: 25.5, saldo: 74.5, estado: EstadoCuota.PARCIAL },
    });
    expect(unidad.aperturas).toHaveLength(1);
  });

  it('un pago rechazado no escribe nada', async () => {
    const r = repo();
    await expect(
      new RegistrarPagoCreditoUseCase(
        r,
        new UnidadDeTrabajoEnMemoria(),
        reloj(),
      ).execute({
        creditoId: 1,
        cuotaId: 10,
        monto: 500,
        metodoPago: 'EFECTIVO',
        usuarioId: 8,
      }),
    ).rejects.toMatchObject({ codigo: 'CREDITO_PAGO_EXCEDE_SALDO' });
    expect(r.crearPago).not.toHaveBeenCalled();
  });

  it('un pago de otro crédito no se puede eliminar desde este', async () => {
    const r = repo({
      findPago: jest.fn().mockResolvedValue({
        id: 5,
        creditoId: 2,
        aplicaciones: [],
      }),
    });
    await expect(
      new EliminarPagoCreditoUseCase(
        r,
        new UnidadDeTrabajoEnMemoria(),
        reloj(),
      ).execute({ creditoId: 1, pagoId: 5 }),
    ).rejects.toMatchObject({ codigo: 'CREDITO_PAGO_NO_ENCONTRADO' });
    expect(r.eliminarPago).not.toHaveBeenCalled();
  });

  it('una mora de otro crédito no se puede pagar desde este', async () => {
    const r = repo({ findCreditoDeMora: jest.fn().mockResolvedValue(2) });
    await expect(
      new PagarMoraCreditoUseCase(
        r,
        new UnidadDeTrabajoEnMemoria(),
        reloj(),
      ).execute({ creditoId: 1, moraId: 3, usuarioId: 8 }),
    ).rejects.toMatchObject({ codigo: 'CREDITO_MORA_NO_ENCONTRADA' });
    expect(r.marcarMoraPagada).not.toHaveBeenCalled();
  });
});
