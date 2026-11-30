import { ModoCorteZona } from '../enums/modo-corte-zona.enum';
import { ZonaFacturacionModoCorteNoPermitidoError } from '../errors/zona-facturacion.errors';

const ESCALONES: readonly ModoCorteZona[] = [
  ModoCorteZona.DESACTIVADO,
  ModoCorteZona.SOLO_LISTA,
  ModoCorteZona.CON_APROBACION,
  ModoCorteZona.AUTOMATICO,
];

/** Modos en los que la cobranza envía avisos de mora reales. */
const MODOS_CON_AVISO: readonly ModoCorteZona[] = [
  ModoCorteZona.CON_APROBACION,
  ModoCorteZona.AUTOMATICO,
];

export type ConfiguracionCorteVigente = {
  modoCorte: ModoCorteZona;
  facturasVencidasCorte: number | null;
  diasGraciaCorte: number | null;
};

/**
 * Se sube un escalón a la vez (primero se comprueba la lista, luego con
 * aprobación y al final automático); bajar se puede directo a cualquiera.
 * De SOLO_LISTA se sube después de un mes en ese modo (C18): la oficina
 * compara al menos un ciclo de cobro antes de que la zona avise y corte.
 */
export function validarCambioModoCorte(
  actual: ModoCorteZona,
  nuevo: ModoCorteZona,
  tiempo: { modoDesde: Date | null; fecha: Date },
): void {
  const desde = ESCALONES.indexOf(actual);
  const hasta = ESCALONES.indexOf(nuevo);
  if (hasta > desde + 1) {
    throw new ZonaFacturacionModoCorteNoPermitidoError(
      `La zona sube un modo a la vez: de ${actual} solo puede pasar a ${ESCALONES[desde + 1]}.`,
    );
  }
  if (
    actual === ModoCorteZona.SOLO_LISTA &&
    hasta > desde &&
    !cumplioUnMes(tiempo.modoDesde, tiempo.fecha)
  ) {
    throw new ZonaFacturacionModoCorteNoPermitidoError(
      'La zona debe pasar al menos un mes en solo lista antes de avisar y cortar.',
    );
  }
}

/** Mismo día del mes siguiente (o el último, si ese mes es más corto). */
function cumplioUnMes(desde: Date | null, fecha: Date): boolean {
  if (!desde) return false;
  const limite = new Date(desde);
  const dia = limite.getUTCDate();
  limite.setUTCDate(1);
  limite.setUTCMonth(limite.getUTCMonth() + 1);
  const ultimo = new Date(
    Date.UTC(limite.getUTCFullYear(), limite.getUTCMonth() + 1, 0),
  ).getUTCDate();
  limite.setUTCDate(Math.min(dia, ultimo));
  return fecha.getTime() >= limite.getTime();
}

/**
 * Lo que necesita el modo: fuera de DESACTIVADO, facturas vencidas y días de
 * gracia; con avisos reales, además las plantillas de aviso de mora y de
 * suspensión (C14).
 */
export function exigirRequisitosModoCorte(
  corte: ConfiguracionCorteVigente,
  plantillasCorteConfiguradas: boolean,
): void {
  if (corte.modoCorte === ModoCorteZona.DESACTIVADO) return;

  if (corte.facturasVencidasCorte === null || corte.diasGraciaCorte === null) {
    throw new ZonaFacturacionModoCorteNoPermitidoError(
      'Para activar el corte la zona necesita las facturas vencidas y los días de gracia.',
    );
  }
  if (
    MODOS_CON_AVISO.includes(corte.modoCorte) &&
    !plantillasCorteConfiguradas
  ) {
    throw new ZonaFacturacionModoCorteNoPermitidoError(
      'Faltan las plantillas de aviso de mora y de suspensión: la zona no puede avisar ni cortar.',
    );
  }
}
