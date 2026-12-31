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
 * Cuánto se queda la zona en cada escalón lo decide la oficina (C18).
 */
export function validarCambioModoCorte(
  actual: ModoCorteZona,
  nuevo: ModoCorteZona,
): void {
  const desde = ESCALONES.indexOf(actual);
  const hasta = ESCALONES.indexOf(nuevo);
  if (hasta > desde + 1) {
    throw new ZonaFacturacionModoCorteNoPermitidoError(
      `La zona sube un modo a la vez: de ${actual} solo puede pasar a ${ESCALONES[desde + 1]}.`,
    );
  }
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
