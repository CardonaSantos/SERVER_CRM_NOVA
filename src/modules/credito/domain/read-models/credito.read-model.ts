import {
  ClasificacionCliente,
  EstadoCredito,
  EstadoCuota,
  EstadoMora,
  FrecuenciaPago,
  InteresTipo,
  OrigenCredito,
} from '../enums/credito.enum';

export type CreditoFiltros = {
  estados?: EstadoCredito[];
  clienteId?: number;
  /** Nombre o apellidos del cliente, o el número del crédito. */
  search?: string;
  sortDir?: 'asc' | 'desc';
};

export type MoraCuotaVista = {
  id: number;
  diasMora: number;
  interes: number;
  estado: EstadoMora;
  calculadoEn: Date;
  pagadoEn: Date | null;
};

export type CuotaVista = {
  id: number;
  numeroCuota: number;
  fechaVenc: Date;
  montoCapital: number;
  montoInteres: number;
  montoTotal: number;
  montoPagado: number;
  estado: EstadoCuota;
  moras: MoraCuotaVista[];
};

export type AplicacionPagoVista = {
  cuotaId: number;
  numeroCuota: number;
  monto: number;
};

export type PagoCreditoVista = {
  id: number;
  montoTotal: number;
  fechaPago: Date;
  metodoPago: string | null;
  referencia: string | null;
  observacion: string | null;
  registradoPor: { id: number; nombre: string } | null;
  aplicaciones: AplicacionPagoVista[];
};

/** Lo que el servidor calcula de las cuotas: la UI no suma. */
export type ResumenCredito = {
  /** Cuotas más moras pendientes: lo que falta por cobrar. */
  saldoPendiente: number;
  pagado: number;
  moraPendiente: number;
  cuotasPagadas: number;
  cuotasVencidas: number;
  proximaCuota: { numeroCuota: number; fechaVenc: Date; saldo: number } | null;
};

export type CreditoBase = {
  id: number;
  clienteId: number;
  clienteNombre: string;
  estado: EstadoCredito;
  montoCapital: number;
  montoTotal: number;
  montoCuota: number;
  engancheMonto: number;
  interesPorcentaje: number;
  interesMoraPorcentaje: number;
  interesTipo: InteresTipo;
  plazoCuotas: number;
  frecuencia: FrecuenciaPago;
  intervaloDias: number;
  fechaInicio: Date;
  fechaFinEstimada: Date;
  origenCredito: OrigenCredito;
  observaciones: string | null;
  creadoPor: { id: number; nombre: string } | null;
  creadoEn: Date;
};

/** Lo que entrega el puerto de consulta: el crédito con sus cuotas. */
export type CreditoConCuotas = CreditoBase & { cuotas: CuotaVista[] };

export type CreditoConPagos = CreditoConCuotas & { pagos: PagoCreditoVista[] };

/** Fila de la lista: los totales y la cuota que sigue, sin las cuotas completas. */
export type CreditoListItem = CreditoBase & { resumen: ResumenCredito };

export type CreditoDetalle = CreditoConPagos & { resumen: ResumenCredito };

export type ContadoresCredito = {
  porEstado: Record<EstadoCredito, number>;
  total: number;
};

/** Primer pago de una factura, ya en días de Guatemala (`YYYY-MM-DD`). */
export type PagoDeFactura = {
  facturaId: number;
  fechaVencimiento: string;
  fechaPagada: string;
};

export type CalificacionCliente = {
  facturasEvaluadas: number;
  puntualidadPct: number;
  promedioAtrasoDias: number;
  medianaAtrasoDias: number;
  /** De los últimos 6 pagos evaluados, cuántos fueron a tiempo. */
  aTiempoRecientes: number;
  puntaje: number;
  clasificacion: ClasificacionCliente;
};

export type FacturaCalificada = PagoDeFactura & {
  pagadaATiempo: boolean;
  /** Días de adelanto (positivo) o de atraso (negativo) frente al vencimiento. */
  diferenciaDias: number;
};

export type CalificacionDetalle = {
  calificacion: CalificacionCliente;
  facturas: FacturaCalificada[];
};
