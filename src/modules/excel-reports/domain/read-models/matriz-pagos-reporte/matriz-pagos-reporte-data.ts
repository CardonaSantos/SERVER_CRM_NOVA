export interface MatrizPagosFacturaRow {
  facturaId: number;

  clienteId: number;

  periodo: string;

  fechaPagoEsperada: Date | null;

  montoFactura: number;

  saldoPendiente: number;

  /** Suma de los pagos registrados a la factura. */
  cobrado: number;
}

export interface MatrizPagosClienteInfo {
  clienteId: number;

  nombre: string;

  telefono: string | null;

  telefonoReferencia: string | null;

  zona: string | null;

  sector: string | null;

  plan: string | null;

  estadoCliente: string;
}

export type MatrizPagosEstadoMes =
  | 'PAGADA'
  | 'PARCIAL'
  | 'PENDIENTE'
  | 'VENCIDA'
  | 'SIN_FACTURA';

/** Lo que pasó con un cliente en un mes (puede sumar más de una factura). */
export interface MatrizPagosCelda {
  estado: MatrizPagosEstadoMes;

  facturado: number;

  cobrado: number;

  pendiente: number;
}

export interface MatrizPagosClienteRow {
  cliente: MatrizPagosClienteInfo;

  /** Una entrada por periodo pedido, en el mismo orden. */
  celdas: MatrizPagosCelda[];

  totalFacturado: number;

  totalCobrado: number;

  totalPendiente: number;

  mesesPagados: number;

  mesesConDeuda: number;
}

export interface MatrizPagosMesRow {
  periodo: string;

  clientes: number;

  pagadas: number;

  parciales: number;

  pendientes: number;

  vencidas: number;

  facturado: number;

  cobrado: number;

  pendiente: number;

  porcentajeCobrado: number;
}

export interface MatrizPagosReporteMetadata {
  generadoEn: Date;

  periodos: string[];

  zonaIds: number[];

  sectorIds: number[];

  clienteIds: number[];

  soloConDeuda: boolean;
}

export interface MatrizPagosReporteResumen {
  clientes: number;

  clientesConDeuda: number;

  clientesAlDia: number;

  facturado: number;

  cobrado: number;

  pendiente: number;

  porcentajeCobrado: number;
}

export interface MatrizPagosReporteData {
  metadata: MatrizPagosReporteMetadata;

  resumen: MatrizPagosReporteResumen;

  porMes: MatrizPagosMesRow[];

  clientes: MatrizPagosClienteRow[];
}
