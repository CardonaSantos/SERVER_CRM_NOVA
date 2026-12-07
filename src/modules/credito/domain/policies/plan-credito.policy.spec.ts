import { FrecuenciaPago } from '../enums/credito.enum';
import { planificarCredito, PlanCreditoInput } from './plan-credito.policy';

const base: PlanCreditoInput = {
  montoCapitalCent: 100000,
  engancheCent: 0,
  interesPorcentaje: 10,
  frecuencia: FrecuenciaPago.QUINCENAL,
  plazoCuotas: 3,
  fechaInicio: '2027-01-31',
  cuotas: null,
};

describe('planificarCredito', () => {
  it('reparte capital e interés sin perder un centavo y fecha cada cuota por periodo', () => {
    const plan = planificarCredito(base);

    expect(plan.montoTotalCent).toBe(110000);
    expect(plan.cuotas.map((c) => c.capitalCent)).toEqual([
      33334, 33333, 33333,
    ]);
    expect(plan.cuotas.map((c) => c.interesCent)).toEqual([3334, 3333, 3333]);
    expect(
      plan.cuotas.reduce((s, c) => s + c.capitalCent + c.interesCent, 0),
    ).toBe(110000);
    expect(plan.cuotas.map((c) => c.venceDia)).toEqual([
      '2027-02-15',
      '2027-03-02',
      '2027-03-17',
    ]);
    expect(plan.fechaFin).toBe('2027-03-17');
    expect(plan.intervaloDias).toBe(15);
    expect(plan.montoCuotaCent).toBe(36667);
  });

  it('el interés es sobre lo financiado, sin el enganche', () => {
    const plan = planificarCredito({ ...base, engancheCent: 20000 });
    expect(plan.montoTotalCent).toBe(88000);
  });

  it('semanal y mensual usan 7 y 30 días', () => {
    expect(
      planificarCredito({ ...base, frecuencia: FrecuenciaPago.SEMANAL })
        .cuotas[0].venceDia,
    ).toBe('2027-02-07');
    expect(
      planificarCredito({ ...base, frecuencia: FrecuenciaPago.MENSUAL })
        .cuotas[0].venceDia,
    ).toBe('2027-03-02');
  });

  it('rechaza enganche igual o mayor al monto, plazo fuera de rango y CUSTOM sin cuotas', () => {
    expect(() => planificarCredito({ ...base, engancheCent: 100000 })).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_ENGANCHE_INVALIDO' }),
    );
    expect(() => planificarCredito({ ...base, plazoCuotas: 0 })).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_PLAN_INVALIDO' }),
    );
    expect(() => planificarCredito({ ...base, plazoCuotas: 121 })).toThrow(
      expect.objectContaining({ codigo: 'CREDITO_PLAN_INVALIDO' }),
    );
    expect(() =>
      planificarCredito({ ...base, frecuencia: FrecuenciaPago.CUSTOM }),
    ).toThrow(expect.objectContaining({ codigo: 'CREDITO_PLAN_INVALIDO' }));
  });

  describe('cuotas a medida', () => {
    const custom: PlanCreditoInput = {
      ...base,
      frecuencia: FrecuenciaPago.CUSTOM,
      plazoCuotas: null,
      cuotas: [
        {
          fechaVencimiento: '2027-02-10',
          capitalCent: 40000,
          interesCent: 1000,
        },
        { fechaVencimiento: '2027-04-10', capitalCent: 60000, interesCent: 0 },
      ],
    };

    it('toma las cuotas tal cual y suma el total', () => {
      const plan = planificarCredito(custom);
      expect(plan.plazoCuotas).toBe(2);
      expect(plan.montoTotalCent).toBe(101000);
      expect(plan.interesPorcentaje).toBe(0);
      expect(plan.fechaFin).toBe('2027-04-10');
      expect(plan.cuotas.map((c) => c.numeroCuota)).toEqual([1, 2]);
    });

    it('exige capital que cuadre, fechas crecientes y frecuencia CUSTOM', () => {
      const cuotas = custom.cuotas!;
      expect(() =>
        planificarCredito({
          ...custom,
          cuotas: [{ ...cuotas[0], capitalCent: 1 }, cuotas[1]],
        }),
      ).toThrow(expect.objectContaining({ codigo: 'CREDITO_PLAN_INVALIDO' }));
      expect(() =>
        planificarCredito({ ...custom, cuotas: [cuotas[1], cuotas[0]] }),
      ).toThrow(expect.objectContaining({ codigo: 'CREDITO_PLAN_INVALIDO' }));
      expect(() =>
        planificarCredito({ ...custom, frecuencia: FrecuenciaPago.MENSUAL }),
      ).toThrow(expect.objectContaining({ codigo: 'CREDITO_PLAN_INVALIDO' }));
      expect(() => planificarCredito({ ...custom, plazoCuotas: 5 })).toThrow(
        expect.objectContaining({ codigo: 'CREDITO_PLAN_INVALIDO' }),
      );
    });
  });
});
