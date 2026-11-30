/** Qué quedó anotado en el historial del cliente. */
export enum TipoCambioCliente {
  CAMBIO_ESTADO = 'CAMBIO_ESTADO',
  DESINSTALACION = 'DESINSTALACION',
  REINSTALACION = 'REINSTALACION',
  SOFT_DELETE = 'SOFT_DELETE',
  RESTAURACION = 'RESTAURACION',
  WHATSAPP_ACTIVADO = 'WHATSAPP_ACTIVADO',
  WHATSAPP_DESACTIVADO = 'WHATSAPP_DESACTIVADO',
  OTRO = 'OTRO',
  /** Se le excluyó del corte automático por mora. */
  EXCLUSION_CORTE = 'EXCLUSION_CORTE',
  /** Se le quitó la exclusión: vuelve a la cobranza normal. */
  FIN_EXCLUSION_CORTE = 'FIN_EXCLUSION_CORTE',
}
