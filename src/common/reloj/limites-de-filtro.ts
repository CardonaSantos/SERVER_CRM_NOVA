import { esFechaNegocioValida, rangoDiasNegocio } from './fecha-negocio';

const SOLO_DIA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Límites de un filtro de fechas que se compara con `>=` y `<=`. `YYYY-MM-DD`
 * es el día completo en Guatemala; con hora se respeta el instante recibido.
 * Cada módulo decide qué error lanza ante un día que no existe.
 */
export function limitesDeFiltroDeFechas(
  desde: string | null | undefined,
  hasta: string | null | undefined,
  fechaInexistente: (mensaje: string) => Error,
): { desde: Date | null; hasta: Date | null } {
  const limite = (valor: string | null | undefined, esHasta: boolean) => {
    if (!valor) return null;
    if (!SOLO_DIA.test(valor)) return new Date(valor);

    if (!esFechaNegocioValida(valor)) {
      throw fechaInexistente(`La fecha ${valor} no existe.`);
    }

    if (!esHasta) return rangoDiasNegocio(valor).gte!;

    // El último instante del día.
    return new Date(rangoDiasNegocio(null, valor).lt!.getTime() - 1);
  };

  return { desde: limite(desde, false), hasta: limite(hasta, true) };
}
