/** Dónde va el seguimiento de un cliente en mora. */
export enum EstadoCasoMora {
  /** En gracia o esperando su lote. */
  ABIERTO = 'ABIERTO',
  /** Dentro de un lote de corte (en simulación, ya listado). */
  EN_COLA = 'EN_COLA',
  SUSPENDIDO = 'SUSPENDIDO',
  RESUELTO = 'RESUELTO',
  CANCELADO = 'CANCELADO',
}

/** En qué quedó el aviso de mora del caso (C3, C5). */
export enum EstadoAvisoMora {
  PENDIENTE = 'PENDIENTE',
  ENVIADO = 'ENVIADO',
  /** No llegó en 24 h: la gracia corre desde el primer intento (C5). */
  NO_ENTREGABLE = 'NO_ENTREGABLE',
  /** Zona en solo lista: no se avisa; la gracia corre desde la detección. */
  OMITIDO_SIMULACION = 'OMITIDO_SIMULACION',
}

export enum MotivoCierreCasoMora {
  PAGO = 'PAGO',
  REACTIVADO = 'REACTIVADO',
  /** Eliminado, desinstalado, ya no activo o cambiado de zona. */
  CLIENTE_NO_ELEGIBLE = 'CLIENTE_NO_ELEGIBLE',
  /** Lo excluyeron del corte automático. */
  EXCLUIDO_MANUAL = 'EXCLUIDO_MANUAL',
  CANCELADO_MANUAL = 'CANCELADO_MANUAL',
  /** La zona pasó de solo lista a modo real, o al revés. */
  CAMBIO_MODO_ZONA = 'CAMBIO_MODO_ZONA',
}
