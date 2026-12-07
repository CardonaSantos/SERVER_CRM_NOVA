import { ClasificacionCliente } from '../enums/credito.enum';
import {
  CalificacionCliente,
  FacturaCalificada,
  PagoDeFactura,
} from '../read-models/credito.read-model';

/** Días de atraso que se perdonan antes de contar un pago como tardío. */
export const TOLERANCIA_ATRASO_DIAS = 3;
const PAGOS_RECIENTES = 6;
const ATRASO_MAXIMO_DIAS = 120;

const MS_DIA = 86_400_000;

function aDia(fecha: string): number {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return Date.UTC(anio, mes - 1, dia);
}

function puntajeInvertido(valor: number, maximo: number): number {
  if (valor <= 0) return 100;
  if (valor >= maximo) return 0;
  return Math.round(100 - (valor / maximo) * 100);
}

function mediana(valores: number[]): number {
  if (valores.length === 0) return 0;
  const ordenados = [...valores].sort((a, b) => a - b);
  const mitad = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 !== 0
    ? ordenados[mitad]
    : (ordenados[mitad - 1] + ordenados[mitad]) / 2;
}

export function clasificarPuntaje(puntaje: number): ClasificacionCliente {
  if (puntaje >= 80) return ClasificacionCliente.CONFIABLE;
  if (puntaje >= 60) return ClasificacionCliente.RIESGO_MEDIO;
  if (puntaje >= 40) return ClasificacionCliente.RIESGO_ALTO;
  return ClasificacionCliente.NO_APROBABLE;
}

/** Positivo = pagó antes del vencimiento; negativo = pagó tarde. */
export function evaluarPagos(
  pagos: readonly PagoDeFactura[],
): FacturaCalificada[] {
  return pagos.map((pago) => {
    const diferenciaDias = Math.round(
      (aDia(pago.fechaVencimiento) - aDia(pago.fechaPagada)) / MS_DIA,
    );
    return {
      ...pago,
      diferenciaDias,
      pagadaATiempo: diferenciaDias >= -TOLERANCIA_ATRASO_DIAS,
    };
  });
}

/** Puntaje 0–100: puntualidad 40 %, mediana de atraso 25 %, promedio 15 %, últimos pagos 20 %. */
export function calificarCliente(
  facturas: readonly FacturaCalificada[],
): CalificacionCliente {
  const atrasos = facturas
    .filter((f) => !f.pagadaATiempo)
    .map((f) => Math.abs(f.diferenciaDias));
  const aTiempo = facturas.length - atrasos.length;
  const puntualidadPct = facturas.length
    ? (aTiempo / facturas.length) * 100
    : 0;
  const promedio = atrasos.length
    ? atrasos.reduce((a, b) => a + b, 0) / atrasos.length
    : 0;
  const medianaAtraso = mediana(atrasos);
  const aTiempoRecientes = facturas
    .slice(-PAGOS_RECIENTES)
    .filter((f) => f.pagadaATiempo).length;

  const puntaje = Math.round(
    puntualidadPct * 0.4 +
      puntajeInvertido(medianaAtraso, ATRASO_MAXIMO_DIAS) * 0.25 +
      puntajeInvertido(promedio, ATRASO_MAXIMO_DIAS) * 0.15 +
      Math.min(aTiempoRecientes * 20, 100) * 0.2,
  );

  return {
    facturasEvaluadas: facturas.length,
    puntualidadPct: Number(puntualidadPct.toFixed(1)),
    promedioAtrasoDias: Math.round(promedio),
    medianaAtrasoDias: medianaAtraso,
    aTiempoRecientes,
    puntaje,
    clasificacion: clasificarPuntaje(puntaje),
  };
}
