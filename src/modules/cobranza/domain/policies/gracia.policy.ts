const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** `YYYY-MM-DD` más `dias` días de calendario (sin horas ni zona horaria). */
export function sumarDias(fecha: string, dias: number): string {
  if (!FORMATO_FECHA.test(fecha) || !Number.isInteger(dias)) {
    throw new RangeError(`Fecha o días inválidos: ${fecha}, ${dias}`);
  }
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const resultado = new Date(Date.UTC(anio, mes - 1, dia + dias));
  return resultado.toISOString().slice(0, 10);
}

/**
 * Primer día en que el caso puede entrar a un lote: la fecha (Guatemala) del
 * envío del aviso, o del primer intento si no se entregó, más la gracia
 * (guía de cobranza §3.4).
 */
export function calcularCortarDesde(
  fechaBase: string,
  diasGracia: number,
): string {
  return sumarDias(fechaBase, diasGracia);
}

/** Las fechas `YYYY-MM-DD` se comparan como texto. */
export function graciaTerminada(
  cortarDesde: string | null,
  hoy: string,
): boolean {
  return cortarDesde !== null && cortarDesde <= hoy;
}
