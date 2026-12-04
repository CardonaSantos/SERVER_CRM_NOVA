import { limitesDeFiltroDeFechas } from 'src/common/reloj/limites-de-filtro';
import { ClienteInstalacionDatosInvalidosError } from '../../domain/errors/cliente-instalacion.errors';

/** Límites de un filtro de fechas de instalaciones (ver `limitesDeFiltroDeFechas`). */
export function limitesDeFiltro(
  desde?: string | null,
  hasta?: string | null,
): { desde: Date | null; hasta: Date | null } {
  return limitesDeFiltroDeFechas(
    desde,
    hasta,
    (mensaje) => new ClienteInstalacionDatosInvalidosError(mensaje),
  );
}
