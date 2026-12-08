export interface IngresosPlanInfo {
  planId: number;

  nombre: string;

  velocidad: string | null;

  precio: number;

  estado: string;
}

/** Cliente activo o suspendido, con lo que decide si se le factura. */
export interface IngresosPlanClienteRow {
  clienteId: number;

  nombre: string;

  activo: boolean;

  planId: number | null;

  zonaId: number | null;

  zona: string | null;

  tieneFechaDesinstalacion: boolean;
}

/** Facturas de un plan en un periodo; `planId` null = clientes sin plan. */
export interface IngresosPlanFacturacionRow {
  planId: number | null;

  periodo: string;

  facturas: number;

  facturado: number;

  cobrado: number;

  pendiente: number;
}

export type IngresosPlanMotivoSinFacturar =
  | 'SIN_PLAN'
  | 'SIN_ZONA'
  | 'FECHA_DE_DESINSTALACION';

// =====================================================
// RESULTADO
// =====================================================

export interface IngresosPlanReporteMetadata {
  generadoEn: Date;

  periodos: string[];

  planIds: number[];

  zonaIds: number[];
}

export interface IngresosPlanReporteResumen {
  clientesFacturables: number;

  clientesSuspendidos: number;

  /** Clientes facturables × precio de su plan: lo que debería facturarse cada mes. */
  ingresoMensualEsperado: number;

  /** Lo que dejan de facturar los clientes suspendidos con su plan. */
  ingresoDetenidoPorSuspension: number;

  /** Ingreso esperado entre clientes facturables. */
  ingresoPromedioPorCliente: number;

  facturas: number;

  facturado: number;

  cobrado: number;

  pendiente: number;

  porcentajeCobrado: number;

  activosSinFacturar: number;
}

export interface IngresosPlanRow {
  plan: string;

  velocidad: string | null;

  precio: number | null;

  estadoPlan: string;

  clientesFacturables: number;

  clientesSuspendidos: number;

  ingresoMensualEsperado: number;

  porcentajeDelIngreso: number;

  facturas: number;

  facturado: number;

  cobrado: number;

  pendiente: number;

  porcentajeCobrado: number;
}

export interface IngresosPlanPeriodoRow {
  plan: string;

  periodo: string;

  facturas: number;

  facturado: number;

  cobrado: number;

  pendiente: number;

  porcentajeCobrado: number;
}

export interface IngresosPlanSinFacturarRow {
  clienteId: number;

  nombre: string;

  zona: string | null;

  plan: string | null;

  motivo: IngresosPlanMotivoSinFacturar;
}

export interface IngresosPlanReporteData {
  metadata: IngresosPlanReporteMetadata;

  resumen: IngresosPlanReporteResumen;

  planes: IngresosPlanRow[];

  porPeriodo: IngresosPlanPeriodoRow[];

  sinFacturar: IngresosPlanSinFacturarRow[];
}
