export enum OrigenLoteCorte {
  /** Lo armó la jornada. */
  CRON = 'CRON',
  MANUAL = 'MANUAL',
}

export enum ModoLoteCorte {
  /** Zona en solo lista: muestra a quién cortaría, sin tocar a nadie. */
  SIMULACION = 'SIMULACION',
  REAL = 'REAL',
}

export enum EstadoLoteCorte {
  PENDIENTE_APROBACION = 'PENDIENTE_APROBACION',
  APROBADO = 'APROBADO',
  EN_EJECUCION = 'EN_EJECUCION',
  COMPLETADO = 'COMPLETADO',
  COMPLETADO_CON_PENDIENTES = 'COMPLETADO_CON_PENDIENTES',
  CANCELADO = 'CANCELADO',
}

export enum EstadoRenglonCorte {
  /** Por cortar. */
  PENDIENTE = 'PENDIENTE',
  EN_PROCESO = 'EN_PROCESO',
  SUSPENDIDO = 'SUSPENDIDO',
  FALLIDO = 'FALLIDO',
  BLOQUEADO_ROUTER = 'BLOQUEADO_ROUTER',
  EXCLUIDO = 'EXCLUIDO',
  OMITIDO_PAGADO = 'OMITIDO_PAGADO',
  /** La cuenta no está activa o hay más de una: no se corta. */
  OMITIDO_NO_APLICA = 'OMITIDO_NO_APLICA',
  /** Solo se reporta (C12). */
  SIN_CUENTA_PPPOE = 'SIN_CUENTA_PPPOE',
  /** Se cortaría si la zona no estuviera en solo lista. */
  SIMULADO = 'SIMULADO',
}

export enum TipoEventoLoteCorte {
  CREADO = 'CREADO',
  APROBADO = 'APROBADO',
  CANCELADO = 'CANCELADO',
  EJECUCION_INICIADA = 'EJECUCION_INICIADA',
  EJECUCION_TERMINADA = 'EJECUCION_TERMINADA',
  RENGLON_EXCLUIDO = 'RENGLON_EXCLUIDO',
  RENGLON_REINTENTADO = 'RENGLON_REINTENTADO',
}

/** Códigos estables de por qué un renglón no se corta. */
export enum CodigoRenglonCorte {
  CUENTA_NO_ACTIVA = 'COBRANZA_CUENTA_NO_ACTIVA',
  CUENTA_AMBIGUA = 'COBRANZA_CUENTA_AMBIGUA',
  SIN_CUENTA_PPPOE = 'COBRANZA_SIN_CUENTA_PPPOE',
  /** Excluido, desinstalado o inactivo al momento de cortar. */
  CLIENTE_NO_ELEGIBLE = 'COBRANZA_CLIENTE_NO_ELEGIBLE',
  ROUTER_SIN_RESPUESTA = 'COBRANZA_ROUTER_SIN_RESPUESTA',
  PPPOE_FALLIDA = 'COBRANZA_PPPOE_FALLIDA',
  REQUIERE_RECUPERACION = 'COBRANZA_OPERACION_REQUIERE_RECUPERACION',
}
