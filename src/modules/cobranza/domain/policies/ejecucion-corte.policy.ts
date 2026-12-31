import { CodigoRenglonCorte } from '../enums/lote-corte.enum';
import { AccesoPppoeCorte, resolverCuentaDeCorte } from './cuenta-corte.policy';

/** Un lote o renglón en proceso sin tocarse más tiempo que esto quedó abandonado. */
export const MINUTOS_ABANDONO = 10;

/**
 * Errores del motor que significan que no se pudo entrar al router: los
 * demás clientes de ese router fallarían igual.
 */
const ERRORES_DE_CONEXION: readonly string[] = [
  'DNS_NO_RESUELTO',
  'CONEXION_RECHAZADA',
  'RED_INALCANZABLE',
  'HOST_INALCANZABLE',
  'TIMEOUT_HANDSHAKE',
  'AUTENTICACION_RECHAZADA',
  'HUELLA_HOST_NO_COINCIDE',
];

export function codigoDeFalloPppoe(
  errorCodigo: string | null,
): CodigoRenglonCorte {
  return errorCodigo !== null && ERRORES_DE_CONEXION.includes(errorCodigo)
    ? CodigoRenglonCorte.ROUTER_SIN_RESPUESTA
    : CodigoRenglonCorte.PPPOE_FALLIDA;
}

export type AccionDeCorte =
  | { accion: 'SUSPENDER'; acceso: AccesoPppoeCorte }
  /** La suspensión anterior falló y dejó la cuenta en error. */
  | { accion: 'REINTENTAR'; acceso: AccesoPppoeCorte; operacionId: number }
  /** Una operación anterior de este renglón ya la dejó suspendida. */
  | { accion: 'YA_SUSPENDIDA' }
  | { accion: 'OMITIR'; codigo: CodigoRenglonCorte };

/** Qué hacer con la cuenta justo antes de cortar (§3.6, paso 3). */
export function accionDeCorte(
  accesos: readonly AccesoPppoeCorte[],
  operacionAnteriorId: number | null,
): AccionDeCorte {
  const cuenta = resolverCuentaDeCorte(accesos);
  if (cuenta.resultado === 'CORTABLE') {
    return { accion: 'SUSPENDER', acceso: cuenta.acceso };
  }

  if (operacionAnteriorId !== null) {
    const conError = accesos.filter((a) => a.accesoActivo && a.cuentaEnError);
    if (conError.length === 1) {
      return {
        accion: 'REINTENTAR',
        acceso: conError[0],
        operacionId: operacionAnteriorId,
      };
    }
    if (accesos.some((a) => a.cuentaSuspendida)) {
      return { accion: 'YA_SUSPENDIDA' };
    }
  }

  return {
    accion: 'OMITIR',
    codigo:
      cuenta.resultado === 'SIN_CUENTA'
        ? CodigoRenglonCorte.SIN_CUENTA_PPPOE
        : cuenta.codigo,
  };
}

/** Una por renglón e intento: repetirla no repite el corte. */
export function claveCorte(renglonId: number, intento: number): string {
  return `CORTE:renglon-${renglonId}:${intento}`;
}

export function claveAvisoSuspension(renglonId: number): string {
  return `SUSPENSION:renglon-${renglonId}`;
}

const FECHA_HORA_GT = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Guatemala',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/** Una corrida de corte por zona y media hora de Guatemala. */
export function claveEjecucionCorte(zonaId: number, instante: Date): string {
  const [fecha, hora] = FECHA_HORA_GT.format(instante).split(' ');
  const minuto = Number(hora.slice(3)) < 30 ? '00' : '30';
  return `EJECUTAR_CORTE:zona-${zonaId}:${fecha}T${hora.slice(0, 2)}:${minuto}`;
}

const MESES = 'ene feb mar abr may jun jul ago sep oct nov dic'.split(' ');

/** Motivo que queda en la operación PPPoE y en el historial (C26). */
export function motivoDeCorte(datos: {
  facturasVencidas: number;
  /** `YYYY-MM-DD` del aviso; null si no se pudo entregar. */
  fechaAviso: string | null;
  diasGracia: number;
}): string {
  const { fechaAviso } = datos;
  const aviso = fechaAviso
    ? `aviso de mora del ${Number(fechaAviso.slice(8, 10))}-${MESES[Number(fechaAviso.slice(5, 7)) - 1]}`
    : 'aviso de mora no entregado';
  return `Corte por mora: ${datos.facturasVencidas} facturas vencidas, ${aviso}, ${datos.diasGracia} días de gracia.`;
}

/** Variables del aviso de suspensión, en orden; el monto va sin la Q. */
export function variablesSuspension(datos: {
  nombre: string;
  facturasVencidas: number;
  montoVencido: number;
}): string[] {
  return [
    datos.nombre || 'cliente',
    String(datos.facturasVencidas),
    datos.montoVencido.toFixed(2),
  ];
}
