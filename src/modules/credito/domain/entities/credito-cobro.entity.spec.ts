import { EstadoCredito, EstadoCuota, EstadoMora } from '../enums/credito.enum';
import { CreditoCobroEntity, CuotaCobro } from './credito-cobro.entity';

const HOY = '2027-03-10';

const cuota = (id: number, p: Partial<CuotaCobro> = {}): CuotaCobro => ({
  id,
  numeroCuota: id,
  venceDia: '2027-04-10',
  totalCent: 10000,
  pagadoCent: 0,
  estado: EstadoCuota.PENDIENTE,
  moras: [],
  ...p,
});

const credito = (
  cuotas: CuotaCobro[],
  estado = EstadoCredito.ACTIVO,
): CreditoCobroEntity =>
  CreditoCobroEntity.rehidratar({ id: 1, estado, cuotas });

describe('CreditoCobroEntity', () => {
  it('un abono deja la cuota parcial y el crédito igual', () => {
    const c = credito([cuota(1), cuota(2)]);
    const cambio = c.registrarPago({
      cuotaId: 1,
      montoCent: 4000,
      fechaPago: null,
      hoy: HOY,
    });
    expect(cambio.cuotas[0]).toMatchObject({
      pagadoCent: 4000,
      estado: EstadoCuota.PARCIAL,
    });
    expect(cambio.estadoCredito).toBe(EstadoCredito.ACTIVO);
    expect(c.saldoDe(1)).toBe(6000);
  });

  it('una cuota vencida abonada sigue vencida; pagada del todo, no', () => {
    const c = credito([cuota(1, { venceDia: '2027-03-01' })]);
    expect(
      c.registrarPago({
        cuotaId: 1,
        montoCent: 2500,
        fechaPago: null,
        hoy: HOY,
      }).cuotas[0].estado,
    ).toBe(EstadoCuota.VENCIDA);
    expect(
      c.registrarPago({
        cuotaId: 1,
        montoCent: 7500,
        fechaPago: null,
        hoy: HOY,
      }).cuotas[0].estado,
    ).toBe(EstadoCuota.PAGADA);
  });

  it('pagar la última cuota completa el crédito, salvo que queden moras', () => {
    const sinMora = credito([cuota(1)]);
    expect(
      sinMora.registrarPago({
        cuotaId: 1,
        montoCent: 10000,
        fechaPago: null,
        hoy: HOY,
      }).estadoCredito,
    ).toBe(EstadoCredito.COMPLETADO);

    const conMora = credito([
      cuota(1, { moras: [{ id: 7, estado: EstadoMora.PENDIENTE }] }),
    ]);
    expect(
      conMora.registrarPago({
        cuotaId: 1,
        montoCent: 10000,
        fechaPago: null,
        hoy: HOY,
      }).estadoCredito,
    ).toBe(EstadoCredito.ACTIVO);
    expect(conMora.pagarMora(7, HOY).estadoCredito).toBe(
      EstadoCredito.COMPLETADO,
    );
  });

  it('rechaza monto de más, monto cero, fecha futura, cuota ajena y crédito cerrado', () => {
    const c = credito([cuota(1)]);
    const base = { cuotaId: 1, montoCent: 100, fechaPago: null, hoy: HOY };
    expect(() => c.registrarPago({ ...base, montoCent: 10001 })).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_PAGO_EXCEDE_SALDO' }),
    );
    expect(() => c.registrarPago({ ...base, montoCent: 0 })).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_PAGO_MONTO_INVALIDO' }),
    );
    expect(() => c.registrarPago({ ...base, fechaPago: '2027-03-11' })).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_PAGO_FECHA_FUTURA' }),
    );
    expect(() => c.registrarPago({ ...base, cuotaId: 99 })).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_CUOTA_NO_ENCONTRADA' }),
    );
    for (const estado of [EstadoCredito.COMPLETADO, EstadoCredito.CANCELADO]) {
      expect(() => credito([cuota(1)], estado).registrarPago(base)).toThrow(
        expect.objectContaining({ codigo: 'CREDITO_NO_ACEPTA_PAGOS' }),
      );
    }
  });

  it('quitar un pago reabre un crédito completado y devuelve la cuota a vencida si ya pasó su día', () => {
    const c = credito(
      [
        cuota(1, {
          venceDia: '2027-03-01',
          pagadoCent: 10000,
          estado: EstadoCuota.PAGADA,
        }),
      ],
      EstadoCredito.COMPLETADO,
    );
    const cambio = c.quitarPago([{ cuotaId: 1, montoCent: 10000 }], HOY);
    expect(cambio.cuotas[0]).toMatchObject({
      pagadoCent: 0,
      estado: EstadoCuota.VENCIDA,
    });
    expect(cambio.estadoCredito).toBe(EstadoCredito.EN_MORA);
  });

  it('un crédito cancelado no cambia sus pagos ni sus moras', () => {
    const c = credito(
      [cuota(1, { moras: [{ id: 3, estado: EstadoMora.PENDIENTE }] })],
      EstadoCredito.CANCELADO,
    );
    expect(() => c.quitarPago([{ cuotaId: 1, montoCent: 1 }], HOY)).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_CANCELADO' }),
    );
    expect(() => c.pagarMora(3, HOY)).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_CANCELADO' }),
    );
  });

  it('pagar una mora: no existe o ya estaba pagada', () => {
    const c = credito([
      cuota(1, {
        moras: [
          { id: 3, estado: EstadoMora.PAGADA },
          { id: 4, estado: EstadoMora.PENDIENTE },
        ],
      }),
    ]);
    expect(() => c.pagarMora(99, HOY)).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_MORA_NO_ENCONTRADA' }),
    );
    expect(() => c.pagarMora(3, HOY)).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_MORA_YA_PAGADA' }),
    );
    expect(c.pagarMora(4, HOY).estadoCredito).toBe(EstadoCredito.ACTIVO);
  });
});
