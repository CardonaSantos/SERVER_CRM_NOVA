/**
 * Días del ciclo de una zona sobre fechas `YYYY-MM-DD` de Guatemala. Un día
 * que el mes no tiene (29, 30 o 31) cuenta como el último del mes (§4.7).
 */

export type DiasCiclo = { diaGeneracion: number; diaPago: number };

export type CicloDeGeneracion = {
  /** Día en que tocó (o toca) generar, `YYYY-MM-DD`. */
  fechaGeneracion: string;
  /** `YYYYMM` que factura esa generación. */
  periodo: string;
  /** Día de pago de ese periodo, `YYYY-MM-DD`. */
  fechaPago: string;
  /** Solo el mismo día se avisa al cliente: los avisos no salen tarde (C23). */
  esDiaDeGeneracion: boolean;
};

const pad = (n: number): string => String(n).padStart(2, '0');

const fechaIso = (anio: number, mes: number, dia: number): string =>
  `${anio}-${pad(mes)}-${pad(dia)}`;

function partes(fecha: string): [number, number, number] {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return [anio, mes, dia];
}

function diasDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

const valido = (dia: number | null | undefined): dia is number =>
  typeof dia === 'number' && Number.isInteger(dia) && dia >= 1;

/** El día configurado dentro de ese mes. */
export function diaEnMes(dia: number, anio: number, mes: number): number {
  return Math.min(dia, diasDelMes(anio, mes));
}

/** true si el día configurado de la zona cae en esa fecha. */
export function tocaEsteDia(dia: number | null, fecha: string): boolean {
  if (!valido(dia)) return false;
  const [anio, mes, d] = partes(fecha);
  return diaEnMes(dia, anio, mes) === d;
}

/**
 * La generación pendiente en esa fecha: la del último día de generación
 * hasta hoy, mientras no pase el día de pago de su periodo (ponerse al día,
 * C23). `null` fuera de esa ventana. El periodo sigue la regla de siempre: el
 * del siguiente día de pago a partir del día de generación.
 */
export function cicloDeGeneracion(
  dias: DiasCiclo,
  fecha: string,
): CicloDeGeneracion | null {
  if (!valido(dias.diaGeneracion) || !valido(dias.diaPago)) return null;
  const [anio, mes, dia] = partes(fecha);

  let anioGen = anio;
  let mesGen = mes;
  if (dia < diaEnMes(dias.diaGeneracion, anio, mes)) {
    mesGen = mes === 1 ? 12 : mes - 1;
    anioGen = mes === 1 ? anio - 1 : anio;
  }
  const diaGen = diaEnMes(dias.diaGeneracion, anioGen, mesGen);

  let anioPago = anioGen;
  let mesPago = mesGen;
  if (diaEnMes(dias.diaPago, anioGen, mesGen) < diaGen) {
    mesPago = mesGen === 12 ? 1 : mesGen + 1;
    anioPago = mesGen === 12 ? anioGen + 1 : anioGen;
  }

  const fechaGeneracion = fechaIso(anioGen, mesGen, diaGen);
  const fechaPago = fechaIso(
    anioPago,
    mesPago,
    diaEnMes(dias.diaPago, anioPago, mesPago),
  );
  if (fecha > fechaPago) return null;

  return {
    fechaGeneracion,
    periodo: `${anioPago}${pad(mesPago)}`,
    fechaPago,
    esDiaDeGeneracion: fecha === fechaGeneracion,
  };
}
