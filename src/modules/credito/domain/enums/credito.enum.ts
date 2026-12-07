export enum EstadoCredito {
  ACTIVO = 'ACTIVO',
  EN_MORA = 'EN_MORA',
  COMPLETADO = 'COMPLETADO',
  CANCELADO = 'CANCELADO',
}

export enum EstadoCuota {
  PENDIENTE = 'PENDIENTE',
  PARCIAL = 'PARCIAL',
  PAGADA = 'PAGADA',
  VENCIDA = 'VENCIDA',
}

export enum EstadoMora {
  PENDIENTE = 'PENDIENTE',
  PAGADA = 'PAGADA',
}

export enum FrecuenciaPago {
  MENSUAL = 'MENSUAL',
  QUINCENAL = 'QUINCENAL',
  SEMANAL = 'SEMANAL',
  CUSTOM = 'CUSTOM',
}

export enum InteresTipo {
  FIJO = 'FIJO',
  VARIABLE = 'VARIABLE',
}

export enum OrigenCredito {
  TIENDA = 'TIENDA',
  CAMPO = 'CAMPO',
  ONLINE = 'ONLINE',
  REFERIDO = 'REFERIDO',
  USUARIO = 'USUARIO',
}

export enum ClasificacionCliente {
  CONFIABLE = 'CONFIABLE',
  RIESGO_MEDIO = 'RIESGO_MEDIO',
  RIESGO_ALTO = 'RIESGO_ALTO',
  NO_APROBABLE = 'NO_APROBABLE',
}

export enum TipoArchivoExpediente {
  DPI = 'DPI',
  CASA = 'CASA',
  NEGOCIO = 'NEGOCIO',
  RECIBO_LUZ = 'RECIBO_LUZ',
  OTRO = 'OTRO',
}

export enum TipoPlantillaLegal {
  CONTRATO = 'CONTRATO',
  PAGARE = 'PAGARE',
}
