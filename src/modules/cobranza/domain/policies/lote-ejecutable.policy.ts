import { LoteCorteEntity } from '../entities/lote-corte.entity';
import { RenglonCorteEntity } from '../entities/renglon-corte.entity';
import { EstadoLoteCorte, ModoLoteCorte } from '../enums/lote-corte.enum';
import { ModoCorteZona } from 'src/modules/zona-facturacion/public/zona-facturacion.types';
import { MINUTOS_ABANDONO } from './ejecucion-corte.policy';

/** Solo estos modos cortan de verdad. */
export function zonaCorta(modo: ModoCorteZona): boolean {
  return (
    modo === ModoCorteZona.CON_APROBACION || modo === ModoCorteZona.AUTOMATICO
  );
}

export function ejecucionAbandonada(
  lote: LoteCorteEntity,
  ahora: Date,
): boolean {
  return (
    ahora.getTime() - lote.actualizadoEn.getTime() >= MINUTOS_ABANDONO * 60_000
  );
}

/**
 * Aprobado, o abandonado a media ejecución, o con pendientes que todavía se
 * pueden intentar.
 */
export function esEjecutable(
  lote: LoteCorteEntity,
  renglones: readonly RenglonCorteEntity[],
  maximoIntentos: number,
  ahora: Date,
): boolean {
  if (lote.modo !== ModoLoteCorte.REAL) return false;
  switch (lote.estado) {
    case EstadoLoteCorte.APROBADO:
      return true;
    case EstadoLoteCorte.EN_EJECUCION:
      return ejecucionAbandonada(lote, ahora);
    case EstadoLoteCorte.COMPLETADO_CON_PENDIENTES:
      return renglones.some((r) => r.porEjecutar(maximoIntentos));
    default:
      return false;
  }
}
