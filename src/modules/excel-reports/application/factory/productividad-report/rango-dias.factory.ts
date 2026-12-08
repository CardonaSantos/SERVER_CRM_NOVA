import { BadRequestException } from '@nestjs/common';

import { dayjs } from 'src/Utils/dayjs.config';

import { TZ } from 'src/Utils/tzgt';

export const RANGO_DIAS_MAX = 366;

export interface RangoDias {
  desdeInclusivo: Date;

  hastaExclusivo: Date;
}

/**
 * Convierte días `YYYY-MM-DD` de Guatemala en un rango de instantes.
 * Sin `hasta`: hoy. Sin `desde`: el primer día del mes de `hasta`.
 */
export function resolverRangoDias(
  fechaDesde: string | undefined,
  fechaHasta: string | undefined,
  ahora: Date = new Date(),
): RangoDias {
  const hasta = fechaHasta
    ? dayjs.tz(fechaHasta, TZ).startOf('day')
    : dayjs(ahora).tz(TZ).startOf('day');

  const desde = fechaDesde
    ? dayjs.tz(fechaDesde, TZ).startOf('day')
    : hasta.startOf('month');

  if (!desde.isValid() || !hasta.isValid()) {
    throw new BadRequestException('Las fechas del reporte no son válidas.');
  }

  if (hasta.isBefore(desde)) {
    throw new BadRequestException(
      'La fecha final no puede ser anterior a la inicial.',
    );
  }

  if (hasta.diff(desde, 'day') + 1 > RANGO_DIAS_MAX) {
    throw new BadRequestException(
      `El rango no puede pasar de ${RANGO_DIAS_MAX} días.`,
    );
  }

  return {
    desdeInclusivo: desde.toDate(),

    hastaExclusivo: hasta.add(1, 'day').startOf('day').toDate(),
  };
}
