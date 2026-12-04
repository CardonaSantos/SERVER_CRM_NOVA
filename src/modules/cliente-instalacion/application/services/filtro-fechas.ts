import {
  esFechaNegocioValida,
  rangoDiasNegocio,
} from 'src/common/reloj/fecha-negocio';
import { ClienteInstalacionDatosInvalidosError } from '../../domain/errors/cliente-instalacion.errors';

const SOLO_DIA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Límites de un filtro de fechas. `YYYY-MM-DD` es el día completo en Guatemala;
 * con hora se respeta el instante recibido.
 */
export function limitesDeFiltro(
  desde?: string | null,
  hasta?: string | null,
): { desde: Date | null; hasta: Date | null } {
  return { desde: limite(desde, 'desde'), hasta: limite(hasta, 'hasta') };
}

function limite(
  valor: string | null | undefined,
  extremo: 'desde' | 'hasta',
): Date | null {
  if (!valor) return null;
  if (!SOLO_DIA.test(valor)) return new Date(valor);

  if (!esFechaNegocioValida(valor)) {
    throw new ClienteInstalacionDatosInvalidosError(
      `La fecha ${valor} no existe.`,
    );
  }

  if (extremo === 'desde') return rangoDiasNegocio(valor).gte!;

  // La consulta compara con `<=`: el último instante del día.
  return new Date(rangoDiasNegocio(null, valor).lt!.getTime() - 1);
}
