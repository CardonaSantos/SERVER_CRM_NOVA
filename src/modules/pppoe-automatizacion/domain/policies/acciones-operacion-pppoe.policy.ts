import { EstadoOperacionPppoe } from 'src/modules/pppoe-operacion/public/pppoe-operacion.types';

import { ContextoEliminacionPppoe } from '../enums/contexto-eliminacion-pppoe.enum';

export type AccionOperacionPppoe = {
  habilitada: boolean;
  motivo: string | null;
};

export type AccionesOperacionPppoe = {
  reintentar: AccionOperacionPppoe & { requiereContrasena: boolean };
  recuperar: AccionOperacionPppoe;
  cancelar: AccionOperacionPppoe;
};

const PERMITIDA: AccionOperacionPppoe = { habilitada: true, motivo: null };
const bloqueada = (motivo: string): AccionOperacionPppoe => ({
  habilitada: false,
  motivo,
});

/** Qué puede hacerse hoy con una operación; refleja lo que validan los comandos. */
export function accionesDeOperacion(params: {
  estado: EstadoOperacionPppoe;
  contextoEliminacion: ContextoEliminacionPppoe | null;
  /** Es el intento más reciente de su cadena. */
  esUltimoIntento: boolean;
  /** La cuenta tiene otra operación pendiente, autorizada o ejecutando. */
  cuentaOcupada: boolean;
  esCambioDePlan?: boolean;
}): AccionesOperacionPppoe {
  const reintentar = accionReintentar(params);

  return {
    reintentar: {
      ...reintentar,
      requiereContrasena:
        reintentar.habilitada &&
        params.contextoEliminacion === ContextoEliminacionPppoe.BAJA_MANUAL,
    },
    recuperar:
      params.estado === EstadoOperacionPppoe.EJECUTANDO
        ? PERMITIDA
        : bloqueada('Solo se recupera una operación que quedó ejecutando.'),
    cancelar:
      params.estado === EstadoOperacionPppoe.PENDIENTE ||
      params.estado === EstadoOperacionPppoe.AUTORIZADA
        ? PERMITIDA
        : bloqueada('Solo se cancela una operación que no ha comenzado.'),
  };
}

function accionReintentar(
  params: Parameters<typeof accionesDeOperacion>[0],
): AccionOperacionPppoe {
  if (
    params.estado !== EstadoOperacionPppoe.FALLIDA &&
    params.estado !== EstadoOperacionPppoe.PARCIAL
  ) {
    return bloqueada('Solo se reintenta una operación fallida o parcial.');
  }

  if (params.esCambioDePlan) {
    return bloqueada('Vuelve a cambiar el plan desde el cliente.');
  }
  if (
    params.contextoEliminacion === ContextoEliminacionPppoe.CONTEXTO_INVALIDO
  ) {
    return bloqueada('La eliminación tiene un contexto inválido.');
  }

  if (!params.esUltimoIntento) {
    return bloqueada('Ya existe un intento posterior de esta operación.');
  }

  if (params.cuentaOcupada) {
    return bloqueada('La cuenta PPPoE tiene otra operación en curso.');
  }

  return PERMITIDA;
}
