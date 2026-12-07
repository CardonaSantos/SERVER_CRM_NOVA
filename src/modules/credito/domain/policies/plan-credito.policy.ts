import Decimal from 'decimal.js';

import { FrecuenciaPago } from '../enums/credito.enum';
import {
  CreditoEngancheInvalidoError,
  CreditoPlanInvalidoError,
} from '../errors/credito.errors';

export const PLAZO_MAXIMO_CUOTAS = 120;

/** Días entre cuotas. Un «mes» son 30 días, como siempre en este módulo. */
export const DIAS_POR_FRECUENCIA: Record<
  Exclude<FrecuenciaPago, FrecuenciaPago.CUSTOM>,
  number
> = {
  [FrecuenciaPago.SEMANAL]: 7,
  [FrecuenciaPago.QUINCENAL]: 15,
  [FrecuenciaPago.MENSUAL]: 30,
};

export type CuotaPersonalizada = {
  /** `YYYY-MM-DD` de Guatemala. */
  fechaVencimiento: string;
  capitalCent: number;
  interesCent: number;
};

export type PlanCreditoInput = {
  montoCapitalCent: number;
  engancheCent: number;
  /** Porcentaje total sobre lo financiado (no por periodo). */
  interesPorcentaje: number;
  frecuencia: FrecuenciaPago;
  plazoCuotas: number | null;
  fechaInicio: string;
  cuotas: readonly CuotaPersonalizada[] | null;
};

export type CuotaPlan = {
  numeroCuota: number;
  venceDia: string;
  capitalCent: number;
  interesCent: number;
};

export type PlanCredito = {
  montoCapitalCent: number;
  engancheCent: number;
  interesPorcentaje: number;
  montoTotalCent: number;
  montoCuotaCent: number;
  plazoCuotas: number;
  frecuencia: FrecuenciaPago;
  intervaloDias: number;
  fechaFin: string;
  cuotas: CuotaPlan[];
};

function sumarDias(dia: string, dias: number): string {
  const [anio, mes, d] = dia.split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1, d + dias)).toISOString().slice(0, 10);
}

function diasEntre(desde: string, hasta: string): number {
  const ms = (dia: string) => {
    const [a, m, d] = dia.split('-').map(Number);
    return Date.UTC(a, m - 1, d);
  };
  return Math.round((ms(hasta) - ms(desde)) / 86_400_000);
}

/** Reparte `total` en `n` partes enteras; las primeras absorben el sobrante de a un centavo. */
export function repartirCentavos(total: number, n: number): number[] {
  const base = Math.floor(total / n);
  const sobrante = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < sobrante ? 1 : 0));
}

/** Calcula todas las cuotas de un crédito: sin tocar la base ni el reloj. */
export function planificarCredito(input: PlanCreditoInput): PlanCredito {
  const financiadoCent = input.montoCapitalCent - input.engancheCent;
  if (input.engancheCent < 0 || financiadoCent <= 0) {
    throw new CreditoEngancheInvalidoError();
  }

  return input.cuotas
    ? planPersonalizado(input, financiadoCent, input.cuotas)
    : planAutomatico(input, financiadoCent);
}

function planAutomatico(
  input: PlanCreditoInput,
  financiadoCent: number,
): PlanCredito {
  if (input.frecuencia === FrecuenciaPago.CUSTOM) {
    throw new CreditoPlanInvalidoError(
      'Con frecuencia CUSTOM hay que enviar las cuotas.',
    );
  }
  const plazo = input.plazoCuotas;
  if (!plazo || plazo < 1 || plazo > PLAZO_MAXIMO_CUOTAS) {
    throw new CreditoPlanInvalidoError(
      `El plazo debe ir de 1 a ${PLAZO_MAXIMO_CUOTAS} cuotas.`,
    );
  }

  const intervaloDias = DIAS_POR_FRECUENCIA[input.frecuencia];
  const interesTotalCent = new Decimal(financiadoCent)
    .mul(input.interesPorcentaje)
    .div(100)
    .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
    .toNumber();
  const capitales = repartirCentavos(financiadoCent, plazo);
  const intereses = repartirCentavos(interesTotalCent, plazo);

  const cuotas = capitales.map((capitalCent, i) => ({
    numeroCuota: i + 1,
    venceDia: sumarDias(input.fechaInicio, intervaloDias * (i + 1)),
    capitalCent,
    interesCent: intereses[i],
  }));
  const montoTotalCent = financiadoCent + interesTotalCent;

  return {
    montoCapitalCent: input.montoCapitalCent,
    engancheCent: input.engancheCent,
    interesPorcentaje: input.interesPorcentaje,
    montoTotalCent,
    montoCuotaCent: Math.round(montoTotalCent / plazo),
    plazoCuotas: plazo,
    frecuencia: input.frecuencia,
    intervaloDias,
    fechaFin: cuotas[cuotas.length - 1].venceDia,
    cuotas,
  };
}

function planPersonalizado(
  input: PlanCreditoInput,
  financiadoCent: number,
  personalizadas: readonly CuotaPersonalizada[],
): PlanCredito {
  if (input.frecuencia !== FrecuenciaPago.CUSTOM) {
    throw new CreditoPlanInvalidoError(
      'Las cuotas a medida van con frecuencia CUSTOM.',
    );
  }
  const n = personalizadas.length;
  if (n < 1 || n > PLAZO_MAXIMO_CUOTAS) {
    throw new CreditoPlanInvalidoError(
      `Envía de 1 a ${PLAZO_MAXIMO_CUOTAS} cuotas.`,
    );
  }
  if (input.plazoCuotas !== null && input.plazoCuotas !== n) {
    throw new CreditoPlanInvalidoError(
      'El plazo no coincide con la cantidad de cuotas.',
    );
  }

  let anterior = input.fechaInicio;
  let capitalCent = 0;
  let interesCent = 0;
  for (const cuota of personalizadas) {
    if (cuota.fechaVencimiento <= anterior) {
      throw new CreditoPlanInvalidoError(
        'Las fechas de las cuotas deben ser posteriores al inicio y crecer una tras otra.',
      );
    }
    if (cuota.capitalCent <= 0 || cuota.interesCent < 0) {
      throw new CreditoPlanInvalidoError(
        'Cada cuota debe llevar un capital mayor a 0.',
      );
    }
    anterior = cuota.fechaVencimiento;
    capitalCent += cuota.capitalCent;
    interesCent += cuota.interesCent;
  }
  if (capitalCent !== financiadoCent) {
    throw new CreditoPlanInvalidoError(
      'El capital de las cuotas debe sumar lo financiado (monto menos enganche).',
    );
  }

  const montoTotalCent = capitalCent + interesCent;
  const fechaFin = personalizadas[n - 1].fechaVencimiento;

  return {
    montoCapitalCent: input.montoCapitalCent,
    engancheCent: input.engancheCent,
    interesPorcentaje: 0,
    montoTotalCent,
    montoCuotaCent: Math.round(montoTotalCent / n),
    plazoCuotas: n,
    frecuencia: FrecuenciaPago.CUSTOM,
    intervaloDias: Math.max(
      1,
      Math.round(diasEntre(input.fechaInicio, fechaFin) / n),
    ),
    fechaFin,
    cuotas: personalizadas.map((c, i) => ({
      numeroCuota: i + 1,
      venceDia: c.fechaVencimiento,
      capitalCent: c.capitalCent,
      interesCent: c.interesCent,
    })),
  };
}
