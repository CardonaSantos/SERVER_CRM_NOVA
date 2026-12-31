import { TipoComunicacion } from '../enums/comunicacion.enum';
import { DeudaInformada } from '../read-models/comunicacion.read-model';
import { esTelefonoEntregable, normalizarTelefonos } from './telefono.policy';

/** Idioma de las plantillas de avisos, tickets y comunicaciones. */
export const IDIOMA_AVISOS = 'es';

/** Espera antes de cada reintento (guía de cobranza §5.7). */
export const ESPERAS_REINTENTO_MINUTOS = [30, 60, 120, 240] as const;

/** El aviso de mora se reintenta hasta 24 h después del primer intento (C5). */
export const PLAZO_AVISO_MORA_HORAS = 24;

/**
 * Una comunicación `ENVIANDO` sin cambios por más tiempo quedó a medias
 * (el proceso murió): pasa a `SIN_CONFIRMAR` y no se reenvía.
 */
export const MINUTOS_ABANDONO_ENVIO = 10;

const MINUTO_MS = 60_000;

/**
 * Cuándo reintentar después de que falló el intento número `intentos`, o
 * null si ya no se reintenta. Los avisos de mora siguen intentando (cada 4 h
 * como máximo) hasta cumplir 24 h desde el primero; el resto, cuatro veces.
 */
export function siguienteIntento(p: {
  tipo: TipoComunicacion;
  intentos: number;
  primerIntentoEn: Date;
  ahora: Date;
}): Date | null {
  const esperas = ESPERAS_REINTENTO_MINUTOS;
  if (p.tipo === TipoComunicacion.AVISO_MORA) {
    const transcurrido = p.ahora.getTime() - p.primerIntentoEn.getTime();
    if (transcurrido >= PLAZO_AVISO_MORA_HORAS * 60 * MINUTO_MS) return null;
    const espera = esperas[Math.min(p.intentos, esperas.length) - 1];
    return new Date(p.ahora.getTime() + espera * MINUTO_MS);
  }
  if (p.intentos > esperas.length) return null;
  return new Date(p.ahora.getTime() + esperas[p.intentos - 1] * MINUTO_MS);
}

export function limiteAbandonoEnvio(ahora: Date): Date {
  return new Date(ahora.getTime() - MINUTOS_ABANDONO_ENVIO * MINUTO_MS);
}

/** Solo el aviso de mora ignora `enviarRecordatorio` (C6). */
export function respetaPreferenciaRecordatorios(
  tipo: TipoComunicacion,
): boolean {
  return tipo !== TipoComunicacion.AVISO_MORA;
}

/** Números distintos y entregables del campo de teléfono del cliente. */
export function telefonosDeEnvio(telefono: string | null): string[] {
  return [
    ...new Set(normalizarTelefonos([telefono]).filter(esTelefonoEntregable)),
  ];
}

const FORMATO_GUATEMALA = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Guatemala',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/**
 * Clave del despacho de una fase de envío en la media hora de Guatemala del
 * instante: `DESPACHAR_COMUNICACIONES:ENVIO_COBRANZA:2027-03-06T10:30`. Cada
 * jornada y cada repaso tienen la suya, así el repaso envía lo que venció.
 */
export function claveDespacho(fase: string, instante: Date): string {
  const partes = FORMATO_GUATEMALA.formatToParts(instante);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((parte) => parte.type === tipo)?.value ?? '';
  const minuto = Number(valor('minute')) < 30 ? '00' : '30';
  return `DESPACHAR_COMUNICACIONES:${fase}:${valor('year')}-${valor('month')}-${valor('day')}T${valor('hour')}:${minuto}`;
}

/**
 * La deuda que decían las variables de un aviso de mora o de suspensión. El
 * orden lo fija cobranza al encolarlos: nombre, facturas vencidas, total y, en
 * el aviso de mora, días de gracia. Los avisos anteriores traen el total con
 * la Q. `null` en los demás tipos o si los valores no se entienden.
 */
export function deudaInformada(
  tipo: TipoComunicacion,
  variables: readonly string[],
): DeudaInformada | null {
  const esAviso = tipo === TipoComunicacion.AVISO_MORA;
  if (!esAviso && tipo !== TipoComunicacion.SUSPENSION) return null;

  const numero = (valor: string | undefined) =>
    valor?.trim() ? Number(valor.trim()) : NaN;
  const facturas = numero(variables[1]);
  const total = numero(variables[2]?.replace(/^Q\s*/, ''));
  if (!Number.isInteger(facturas) || !Number.isFinite(total)) return null;

  const dias = esAviso ? numero(variables[3]) : NaN;
  return {
    facturas,
    total,
    diasGracia: Number.isInteger(dias) ? dias : null,
  };
}
