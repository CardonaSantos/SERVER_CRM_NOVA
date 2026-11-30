import { MotivoCierreCasoMora } from '../enums/caso-mora.enum';
import { ResumenMora } from './morosidad.policy';

/** Lo que importa del cliente para la cobranza (§3.2). */
export type SituacionCobranzaCliente = {
  clienteId: number;
  facturacionZonaId: number | null;
  eliminado: boolean;
  desinstalado: boolean;
  /** `estadoCliente = ACTIVO`. */
  activo: boolean;
  excluidoDelCorte: boolean;
};

/** Se evalúa en esa zona: no eliminado, no desinstalado, activo y sin exclusión. */
export function esElegible(
  situacion: SituacionCobranzaCliente,
  zonaId: number,
): boolean {
  return (
    situacion.facturacionZonaId === zonaId &&
    !situacion.eliminado &&
    !situacion.desinstalado &&
    situacion.activo &&
    !situacion.excluidoDelCorte
  );
}

/**
 * Por qué se cierra un caso abierto en la evaluación diaria; `null` si sigue.
 * Primero la exclusión, luego la elegibilidad, el cambio de modo de la zona
 * (un caso simulado no avanza en modo real ni al revés: nadie se corta sin
 * aviso real) y por último el pago (con el umbral congelado del caso).
 */
export function motivoCierreEnEvaluacion(params: {
  caso: {
    facturacionZonaId: number;
    simulado: boolean;
    umbralAplicado: number;
  };
  /** `null` si el cliente ya no existe para la cobranza. */
  situacion: SituacionCobranzaCliente | null;
  resumen: ResumenMora;
  zonaSimula: boolean;
}): MotivoCierreCasoMora | null {
  const { caso, situacion, resumen, zonaSimula } = params;

  if (situacion?.excluidoDelCorte) return MotivoCierreCasoMora.EXCLUIDO_MANUAL;
  if (!situacion || !esElegible(situacion, caso.facturacionZonaId)) {
    return MotivoCierreCasoMora.CLIENTE_NO_ELEGIBLE;
  }
  if (caso.simulado !== zonaSimula) {
    return MotivoCierreCasoMora.CAMBIO_MODO_ZONA;
  }
  if (resumen.facturasVencidas < caso.umbralAplicado) {
    return MotivoCierreCasoMora.PAGO;
  }
  return null;
}
