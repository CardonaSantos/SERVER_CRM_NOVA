import { BadRequestException } from '@nestjs/common';

import { dayjs } from 'src/Utils/dayjs.config';

import { TZ } from 'src/Utils/tzgt';

export const INGRESOS_PLAN_MAX_MESES = 24;

const FORMATO = 'YYYYMM';

/**
 * Lista los periodos `YYYYMM` entre `desde` y `hasta`, ambos incluidos.
 * Sin ninguno: el mes en curso de Guatemala. Con uno solo, ese mes.
 */
export function resolverPeriodosIngresos(
  desde: string | undefined,
  hasta: string | undefined,
  ahora: Date = new Date(),
): string[] {
  const actual = dayjs(ahora).tz(TZ).format(FORMATO);

  const inicio = desde ?? hasta ?? actual;

  const fin = hasta ?? desde ?? actual;

  if (fin < inicio) {
    throw new BadRequestException(
      'periodoHasta no puede ser anterior a periodoDesde.',
    );
  }

  const periodos: string[] = [];

  let cursor = dayjs.utc(`${inicio}01`, 'YYYYMMDD');

  const limite = dayjs.utc(`${fin}01`, 'YYYYMMDD');

  while (!cursor.isAfter(limite)) {
    periodos.push(cursor.format(FORMATO));

    if (periodos.length > INGRESOS_PLAN_MAX_MESES) {
      throw new BadRequestException(
        `El rango no puede pasar de ${INGRESOS_PLAN_MAX_MESES} meses.`,
      );
    }

    cursor = cursor.add(1, 'month');
  }

  return periodos;
}
