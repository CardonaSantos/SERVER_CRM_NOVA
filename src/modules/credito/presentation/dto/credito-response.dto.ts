export class UsuarioRefResponseDto {
  id: number;
  nombre: string;
}

export class MoraCuotaResponseDto {
  id: number;
  diasMora: number;
  interes: number;
  /** `PENDIENTE` o `PAGADA` */
  estado: string;
  /** ISO 8601 */
  calculadoEn: string;
  /** ISO 8601 */
  pagadoEn: string | null;
}

export class CuotaResponseDto {
  id: number;
  numeroCuota: number;
  /** ISO 8601 */
  fechaVenc: string;
  montoCapital: number;
  montoInteres: number;
  montoTotal: number;
  montoPagado: number;
  /** `PENDIENTE`, `PARCIAL`, `PAGADA` o `VENCIDA` */
  estado: string;
  moras: MoraCuotaResponseDto[];
}

export class AplicacionPagoResponseDto {
  cuotaId: number;
  numeroCuota: number;
  monto: number;
}

export class PagoCreditoResponseDto {
  id: number;
  montoTotal: number;
  /** ISO 8601 */
  fechaPago: string;
  metodoPago: string | null;
  referencia: string | null;
  observacion: string | null;
  registradoPor: UsuarioRefResponseDto | null;
  aplicaciones: AplicacionPagoResponseDto[];
}

export class ProximaCuotaResponseDto {
  numeroCuota: number;
  /** ISO 8601 */
  fechaVenc: string;
  saldo: number;
}

/** Calculado por el servidor: no sumar en la UI. */
export class ResumenCreditoResponseDto {
  /** Cuotas por pagar más moras pendientes */
  saldoPendiente: number;
  pagado: number;
  moraPendiente: number;
  cuotasPagadas: number;
  cuotasVencidas: number;
  proximaCuota: ProximaCuotaResponseDto | null;
}

export class CreditoResponseDto {
  id: number;
  clienteId: number;
  clienteNombre: string;
  /** `ACTIVO`, `EN_MORA`, `COMPLETADO` o `CANCELADO` */
  estado: string;
  montoCapital: number;
  montoTotal: number;
  montoCuota: number;
  engancheMonto: number;
  interesPorcentaje: number;
  interesMoraPorcentaje: number;
  /** `FIJO` o `VARIABLE` */
  interesTipo: string;
  plazoCuotas: number;
  /** `MENSUAL`, `QUINCENAL`, `SEMANAL` o `CUSTOM` */
  frecuencia: string;
  intervaloDias: number;
  /** ISO 8601 */
  fechaInicio: string;
  /** ISO 8601 */
  fechaFinEstimada: string;
  /** `TIENDA`, `CAMPO`, `ONLINE`, `REFERIDO` o `USUARIO` */
  origenCredito: string;
  observaciones: string | null;
  creadoPor: UsuarioRefResponseDto | null;
  /** ISO 8601 */
  creadoEn: string;
  resumen: ResumenCreditoResponseDto;
}

export class CreditoDetalleResponseDto extends CreditoResponseDto {
  cuotas: CuotaResponseDto[];
  /** Más reciente primero */
  pagos: PagoCreditoResponseDto[];
}

export class ContadoresCreditoResponseDto {
  /** Una clave por estado, con 0 si no hay */
  porEstado: Record<string, number>;
  total: number;
}

export class FacturaCalificadaResponseDto {
  facturaId: number;
  /** Día de Guatemala `YYYY-MM-DD` */
  fechaVencimiento: string;
  /** Día del primer pago, `YYYY-MM-DD` */
  fechaPagada: string;
  /** Hasta 3 días de atraso cuenta como a tiempo */
  pagadaATiempo: boolean;
  /** Positivo: adelanto; negativo: atraso */
  diferenciaDias: number;
}

export class CalificacionClienteResponseDto {
  facturasEvaluadas: number;
  puntualidadPct: number;
  promedioAtrasoDias: number;
  medianaAtrasoDias: number;
  /** De los últimos 6 pagos evaluados, cuántos fueron a tiempo */
  aTiempoRecientes: number;
  /** 0–100 */
  puntaje: number;
  /** `CONFIABLE`, `RIESGO_MEDIO`, `RIESGO_ALTO` o `NO_APROBABLE` */
  clasificacion: string;
}

export class CalificacionDetalleResponseDto {
  calificacion: CalificacionClienteResponseDto;
  facturas: FacturaCalificadaResponseDto[];
}
