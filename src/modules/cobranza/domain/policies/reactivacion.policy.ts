import { MotivoCierreCasoMora } from '../enums/caso-mora.enum';
import { SituacionCobranzaCliente } from './seguimiento-caso.policy';

/** Días de la zona con los que la generación arma el periodo. */
export type CicloFacturacionZona = {
  diaGeneracion: number;
  diaPago: number;
};

/**
 * Por qué se cierra un caso suspendido en la revisión diaria (§5.4); `null`
 * si sigue suspendido. La reconexión es manual (C2): un cliente `ACTIVO` es
 * uno que la oficina reconectó.
 */
export function motivoCierreSuspendido(
  situacion: SituacionCobranzaCliente | null,
): MotivoCierreCasoMora | null {
  if (!situacion || situacion.eliminado || situacion.desinstalado) {
    return MotivoCierreCasoMora.CLIENTE_NO_ELEGIBLE;
  }
  if (situacion.activo) return MotivoCierreCasoMora.REACTIVADO;
  return null;
}

/**
 * Periodo `YYYYMM` que la generación de este mes ya debió facturar, o `null`
 * si su día aún no llega (entonces la generación lo facturará, C8). Sigue la
 * regla de la generación: el periodo es el del siguiente día de pago a
 * partir del día de generación; los días 29–31 cuentan como el último del mes.
 */
export function periodoYaGenerado(
  ciclo: CicloFacturacionZona,
  fechaOperativa: string,
): string | null {
  const [anio, mes, dia] = fechaOperativa.split('-').map(Number);
  const diasDelMes = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const diaGeneracion = Math.min(ciclo.diaGeneracion, diasDelMes);
  if (dia < diaGeneracion) return null;

  const diaPago = Math.min(ciclo.diaPago, diasDelMes);
  const siguiente = diaPago < diaGeneracion;
  const mesPeriodo = siguiente ? (mes % 12) + 1 : mes;
  const anioPeriodo = siguiente && mes === 12 ? anio + 1 : anio;
  return `${anioPeriodo}${String(mesPeriodo).padStart(2, '0')}`;
}

export function claveReactivacion(operacionId: number): string {
  return `REACTIVACION:operacion-${operacionId}`;
}

/** Variables de `REACTIVACION_SERVICIO_PLANTILLA`: el nombre del cliente. */
export function variablesReactivacion(datos: { nombre: string }): string[] {
  return [datos.nombre || 'cliente'];
}
