import { EstadoAutorizacionDesinstalacion } from '../enums/estado-autorizacion-desinstalacion.enum';
import { EstadoDesinstalacionCliente } from '../enums/estado-desinstalacion-cliente.enum';
import { estadoDeBaja } from './baja-desinstalacion.policy';

export type AccionDesinstalacion = {
  habilitada: boolean;
  motivo: string | null;
};

export type AccionesDesinstalacion = Record<
  | 'editar'
  | 'editarCostos'
  | 'gestionarTecnicos'
  | 'reprogramar'
  | 'solicitarAutorizacion'
  | 'aprobar'
  | 'rechazar'
  | 'completar'
  | 'cancelar'
  | 'fallar'
  | 'subirEvidencia',
  AccionDesinstalacion
>;

export type DatosParaAcciones = {
  estado: EstadoDesinstalacionCliente;
  acceso: {
    metodoAutenticacion: string;
    estado: string;
    cuentaPppoe: { estado: string } | null;
  } | null;
  ultimaAutorizacion: { estado: string } | null;
};

/** Qué admite la desinstalación ahora, con las mismas reglas que los casos de uso. */
export function calcularAcciones({
  estado,
  acceso,
  ultimaAutorizacion,
}: DatosParaAcciones): AccionesDesinstalacion {
  const E = EstadoDesinstalacionCliente;
  const programada = estado === E.PROGRAMADA;
  const enProceso = estado === E.EN_PROCESO;
  const abierta = programada || enProceso;
  const baja = estadoDeBaja(acceso?.estado, acceso?.cuentaPppoe?.estado);
  const cortado = enProceso && baja.confirmada;
  const pendiente =
    ultimaAutorizacion?.estado === EstadoAutorizacionDesinstalacion.PENDIENTE;
  const sinCuenta =
    acceso?.metodoAutenticacion === 'PPPOE' && !acceso.cuentaPppoe;
  const accesoAprobable = !!acceso && acceso.estado !== 'BAJA' && !sinCuenta;

  const cerrada = 'La desinstalación ya está cerrada.';
  const yaCortado =
    'El servicio ya se dio de baja: complétala e indica si se recuperó el equipo.';
  const motivoAcceso = !acceso
    ? 'La desinstalación no tiene un acceso de internet asociado.'
    : sinCuenta
      ? 'El acceso PPPoE no tiene una cuenta asociada.'
      : 'El acceso ya está dado de baja.';

  return {
    editar: accion(abierta && !cortado, abierta ? yaCortado : cerrada),
    editarCostos: accion(abierta, cerrada),
    gestionarTecnicos: accion(abierta, cerrada),
    reprogramar: accion(
      programada,
      'Solo una desinstalación programada puede reprogramarse.',
    ),
    solicitarAutorizacion: accion(
      programada && !ultimaAutorizacion && accesoAprobable,
      !programada
        ? 'Solo se solicita mientras está programada.'
        : ultimaAutorizacion
          ? 'Ya tiene una autorización solicitada.'
          : motivoAcceso,
    ),
    aprobar: accion(
      programada && pendiente && accesoAprobable,
      programada && pendiente
        ? motivoAcceso
        : 'No hay una autorización pendiente.',
    ),
    rechazar: accion(
      programada && pendiente,
      'No hay una autorización pendiente.',
    ),
    completar: accion(
      enProceso && !baja.cuentaSinEliminar,
      enProceso
        ? 'La baja PPPoE no está confirmada: recupera la operación antes de completar.'
        : 'Solo una desinstalación en proceso puede completarse.',
    ),
    cancelar: accion(abierta && !cortado, abierta ? yaCortado : cerrada),
    fallar: accion(
      enProceso && !cortado,
      enProceso
        ? yaCortado
        : 'Solo una desinstalación en proceso puede marcarse como fallida.',
    ),
    subirEvidencia: accion(true, ''),
  };
}

function accion(
  habilitada: boolean,
  motivoDeshabilitada: string,
): AccionDesinstalacion {
  return { habilitada, motivo: habilitada ? null : motivoDeshabilitada };
}
