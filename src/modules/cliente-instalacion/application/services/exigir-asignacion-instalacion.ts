import { ClienteInstalacionProhibidaError } from '../../domain/errors/cliente-instalacion.errors';
import { ClienteInstalacionRepositoryPort } from '../../domain/ports/cliente-instalacion-repository.port';

/** El técnico solo actúa sobre instalaciones donde figura asignado. */
export async function exigirAsignacionInstalacion(
  instalaciones: ClienteInstalacionRepositoryPort,
  instalacionId: number,
  tecnicoId: number,
  mensaje: string,
): Promise<void> {
  const asignada = await instalaciones.findByIdAssignedToTechnician({
    instalacionId,
    tecnicoId,
  });

  if (!asignada) {
    throw new ClienteInstalacionProhibidaError(mensaje);
  }
}
