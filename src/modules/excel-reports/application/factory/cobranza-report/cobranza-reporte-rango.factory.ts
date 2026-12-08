import { BadRequestException } from '@nestjs/common';

import { dayjs } from 'src/Utils/dayjs.config';

import { TZ } from 'src/Utils/tzgt';

/** Un reporte de caja de más de un año es una consulta mal acotada, no un cuadre. */
export const COBRANZA_REPORTE_MAX_DIAS = 366;

export interface CobranzaReporteRango {
  fechaPagoDesdeInclusivo: Date;

  fechaPagoHastaExclusivo: Date;
}

/**
 * Convierte los días `YYYY-MM-DD` de Guatemala en un rango de instantes.
 * Sin `hasta`: hoy. Sin `desde`: el primer día del mes de `hasta`.
 */
export function resolverRangoCobranza(
  fechaDesde: string | undefined,
  fechaHasta: string | undefined,
  ahora: Date = new Date(),
): CobranzaReporteRango {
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

  if (hasta.diff(desde, 'day') + 1 > COBRANZA_REPORTE_MAX_DIAS) {
    throw new BadRequestException(
      `El rango no puede pasar de ${COBRANZA_REPORTE_MAX_DIAS} días.`,
    );
  }

  return {
    fechaPagoDesdeInclusivo: desde.toDate(),

    fechaPagoHastaExclusivo: hasta.add(1, 'day').startOf('day').toDate(),
  };
}
