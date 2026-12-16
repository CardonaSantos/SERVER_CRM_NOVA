import { EstadoInstalacionCliente } from '../enums/estado-instalacion-cliente.enum';
import { InstalacionTecnicaAccion } from '../read-models/instalacion-tecnica.read-model';

export type AccionesOficinaInstalacion = Record<
  | 'editar'
  | 'reprogramar'
  | 'completar'
  | 'cancelar'
  | 'anular'
  | 'eliminar'
  | 'subirEvidencia'
  | 'revelarCredenciales'
  | 'reintentarPrealta',
  InstalacionTecnicaAccion
>;

type AccesoDeInstalacion = {
  tecnologia: string;
  metodoAutenticacion: string;
} | null;

/**
 * Qué admite la instalación desde oficina, con las mismas reglas que la
 * entidad. Activar PPPoE no está aquí: lo decide la cuenta (`pppoe-cuentas`).
 */
export function calcularAccionesOficina(
  estado: EstadoInstalacionCliente,
  acceso: AccesoDeInstalacion,
  tieneCuentaPppoe: boolean,
): AccionesOficinaInstalacion {
  const E = EstadoInstalacionCliente;
  const porHacer = estado === E.PROGRAMADA || estado === E.REPROGRAMADA;
  const cerrada = [E.COMPLETADA, E.CANCELADA, E.FALLIDA].includes(estado);
  const esGponPppoe =
    acceso?.tecnologia === 'FIBRA_GPON' &&
    acceso.metodoAutenticacion === 'PPPOE';

  return {
    editar: accion(
      !cerrada,
      'No se puede editar una instalación completada, cancelada o fallida.',
    ),
    reprogramar: accion(
      porHacer,
      'Solo una instalación programada o reprogramada puede reprogramarse.',
    ),
    completar: accion(
      estado === E.EN_PROCESO,
      'Solo una instalación en proceso puede completarse.',
    ),
    cancelar: accion(
      estado !== E.COMPLETADA && estado !== E.CANCELADA,
      'La instalación ya no admite cancelación.',
    ),
    anular: accion(
      estado === E.COMPLETADA,
      'Solo se anula una instalación completada.',
    ),
    eliminar: accion(
      porHacer || estado === E.CANCELADA,
      'Solo se elimina una instalación programada, reprogramada o cancelada.',
    ),
    subirEvidencia: accion(
      estado !== E.CANCELADA,
      'No se pueden agregar evidencias a una instalación cancelada.',
    ),
    revelarCredenciales: accion(
      tieneCuentaPppoe,
      'La instalación no tiene una cuenta PPPoE preparada.',
    ),
    reintentarPrealta: accion(
      esGponPppoe && !tieneCuentaPppoe,
      'No hay un acceso PPPoE pendiente de prealta.',
    ),
  };
}

function accion(
  habilitada: boolean,
  motivoDeshabilitada: string,
): InstalacionTecnicaAccion {
  return { habilitada, motivo: habilitada ? null : motivoDeshabilitada };
}
