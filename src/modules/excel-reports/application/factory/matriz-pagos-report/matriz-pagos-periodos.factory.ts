import { BadRequestException } from '@nestjs/common';

import { dayjs } from 'src/Utils/dayjs.config';

import { TZ } from 'src/Utils/tzgt';

export const MATRIZ_PAGOS_MAX_MESES = 24;

export const MATRIZ_PAGOS_MESES_POR_DEFECTO = 6;

const FORMATO = 'YYYYMM';

/**
 * Periodos `YYYYMM` de la matriz, ambos extremos incluidos.
 * Sin nada: los últimos seis meses hasta el actual. Solo `hasta`: seis meses
 * que terminan en él. Solo `desde`: de ahí hasta el mes en curso.
 */
export function resolverPeriodosMatriz(
  desde: string | undefined,
  hasta: string | undefined,
  ahora: Date = new Date(),
): string[] {
  const actual = dayjs(ahora).tz(TZ).format(FORMATO);

  const fin = hasta ?? actual;

  const inicio =
    desde ??
    dayjs
      .utc(`${fin}01`, 'YYYYMMDD')
      .subtract(MATRIZ_PAGOS_MESES_POR_DEFECTO - 1, 'month')
      .format(FORMATO);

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

    if (periodos.length > MATRIZ_PAGOS_MAX_MESES) {
      throw new BadRequestException(
        `El rango no puede pasar de ${MATRIZ_PAGOS_MAX_MESES} meses.`,
      );
    }

    cursor = cursor.add(1, 'month');
  }

  return periodos;
}
