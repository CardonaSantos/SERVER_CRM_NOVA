/** Factura de internet vencida, tal como sale de la base. */
export interface MorosidadFacturaRow {
  facturaId: number;

  clienteId: number;

  periodo: string;

  fechaPagoEsperada: Date;

  estadoFactura: string;

  montoFactura: number;

  saldoPendiente: number;
}

/** Cliente con la zona, el plan y el contacto que necesita quien cobra. */
export interface MorosidadClienteInfo {
  clienteId: number;

  nombre: string;

  telefono: string | null;

  direccion: string | null;

  zonaId: number | null;

  zona: string | null;

  sector: string | null;

  plan: string | null;

  precioPlan: number | null;

  estadoCliente: string;

  estadoCobranza: string;

  excluidoDelCorte: boolean;

  ultimoPago: Date | null;
}

export interface MorosidadCasoRow {
  casoId: number;

  clienteId: number;

  clienteNombre: string;

  zonaId: number;

  zona: string;

  estado: string;

  facturasVencidasAlAbrir: number;

  montoVencidoAlAbrir: number;

  estadoAviso: string;

  avisoEnviadoEn: Date | null;

  /** Día (Guatemala) desde el que puede entrar a un lote de corte. */
  cortarDesde: Date | null;

  suspendidoEn: Date | null;

  creadoEn: Date;
}

export interface MorosidadZonaInfo {
  zonaId: number;

  nombre: string;

  modoCorte: string;

  diasGraciaCorte: number | null;
}

// =====================================================
// RESULTADO
// =====================================================

export interface MorosidadReporteMetadata {
  generadoEn: Date;

  fechaCorte: Date;

  zonaIds: number[];

  sectorIds: number[];

  estadosCobranza: string[];

  diasAtrasoMinimo: number;
}

export interface MorosidadReporteResumen {
  clientesMorosos: number;

  facturasVencidas: number;

  saldoVencido: number;

  saldoPromedioPorCliente: number;

  /** Cobro mensual de los planes de los clientes morosos. */
  ingresoMensualEnRiesgo: number;

  clientesSuspendidos: number;

  clientesExcluidosDelCorte: number;

  /** Con un caso de mora ABIERTO, EN_COLA o SUSPENDIDO. */
  clientesConCaso: number;

  /** Caso abierto o en cola cuyo día de corte ya llegó. */
  listosParaCorte: number;

  /** Caso con el aviso sin entregar. */
  sinAvisoEntregado: number;

  /** Morosos sin ningún pago registrado. */
  nuncaHanPagado: number;
}

export interface MorosidadTramoRow {
  etiqueta: string;

  clientes: number;

  facturas: number;

  saldo: number;

  porcentajeSaldo: number;
}

export interface MorosidadZonaRow {
  zona: string;

  modoCorte: string;

  diasGraciaCorte: number | null;

  clientes: number;

  facturas: number;

  saldo: number;

  suspendidos: number;

  excluidosDelCorte: number;

  listosParaCorte: number;
}

export interface MorosidadClienteRow {
  clienteId: number;

  nombre: string;

  telefono: string | null;

  direccion: string | null;

  zonaId: number | null;

  zona: string | null;

  sector: string | null;

  plan: string | null;

  precioPlan: number | null;

  estadoCliente: string;

  estadoCobranza: string;

  excluidoDelCorte: boolean;

  facturasVencidas: number;

  saldoVencido: number;

  periodoMasAntiguo: string;

  diasAtraso: number;

  tramo: string;

  ultimoPago: Date | null;

  caso: MorosidadCasoRow | null;
}

export interface MorosidadFacturaDetalleRow {
  facturaId: number;

  clienteId: number;

  clienteNombre: string;

  zona: string | null;

  periodo: string;

  fechaPagoEsperada: Date;

  diasAtraso: number;

  estadoFactura: string;

  montoFactura: number;

  saldoPendiente: number;
}

export interface MorosidadReporteData {
  metadata: MorosidadReporteMetadata;

  resumen: MorosidadReporteResumen;

  tramos: MorosidadTramoRow[];

  zonas: MorosidadZonaRow[];

  clientes: MorosidadClienteRow[];

  facturas: MorosidadFacturaDetalleRow[];

  casos: MorosidadCasoRow[];
}
