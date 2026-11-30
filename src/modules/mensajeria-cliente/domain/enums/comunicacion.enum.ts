/** Qué se le comunica al cliente. */
export enum TipoComunicacion {
  FACTURA_GENERADA = 'FACTURA_GENERADA',
  RECORDATORIO_1 = 'RECORDATORIO_1',
  RECORDATORIO_2 = 'RECORDATORIO_2',
  DIA_PAGO = 'DIA_PAGO',
  /** Aviso de corte: sale aunque el cliente no quiera recordatorios (C6). */
  AVISO_MORA = 'AVISO_MORA',
  SUSPENSION = 'SUSPENSION',
  REACTIVACION = 'REACTIVACION',
}

export enum EstadoComunicacion {
  /** En cola: sale cuando llega `programadaPara` (también tras un fallo). */
  PENDIENTE = 'PENDIENTE',
  ENVIANDO = 'ENVIANDO',
  ENVIADA = 'ENVIADA',
  /** No salió y ya no se reintenta. */
  FALLIDA = 'FALLIDA',
  OMITIDA = 'OMITIDA',
  /** Aviso de mora que no se pudo entregar: la gracia corre igual (C5). */
  NO_ENTREGABLE = 'NO_ENTREGABLE',
  /** No se sabe si llegó: no se reenvía. */
  SIN_CONFIRMAR = 'SIN_CONFIRMAR',
}

/** Códigos estables de por qué una comunicación no quedó enviada. */
export enum MotivoComunicacion {
  CLIENTE_ELIMINADO = 'CLIENTE_ELIMINADO',
  CLIENTE_SIN_RECORDATORIOS = 'CLIENTE_SIN_RECORDATORIOS',
  WHATSAPP_DESACTIVADO = 'WHATSAPP_DESACTIVADO',
  SIN_TELEFONO_VALIDO = 'SIN_TELEFONO_VALIDO',
  PLANTILLA_NO_CONFIGURADA = 'PLANTILLA_NO_CONFIGURADA',
  REINTENTOS_AGOTADOS = 'REINTENTOS_AGOTADOS',
  SIN_ENTREGA_EN_24_HORAS = 'SIN_ENTREGA_EN_24_HORAS',
  ENVIO_SIN_CONFIRMAR = 'ENVIO_SIN_CONFIRMAR',
}
