import {
  EstadoLoteCorte,
  EstadoRenglonCorte,
  ModoLoteCorte,
  OrigenLoteCorte,
  TipoEventoLoteCorte,
} from '../../domain/enums/lote-corte.enum';
import { ReferenciaResponseDto } from './caso-mora-response.dto';

export class ConteoRenglonesResponseDto {
  /** Clientes en el lote */
  total: number;
  /** Cuántos hay en cada estado (todos los estados, con 0 si no hay) */
  porEstado: Record<EstadoRenglonCorte, number>;
  /** Suma vencida de quienes no se excluyeron ni se omitieron */
  montoVencido: number;
}

export class LoteCorteResponseDto {
  /** Id del lote */
  id: number;
  /** Zona de facturación */
  zona: ReferenciaResponseDto;
  /** Jornada del lote (`YYYY-MM-DD`) */
  fechaOperativa: string;
  /** `CRON` (jornada) o `MANUAL` */
  origen: OrigenLoteCorte;
  /** `SIMULACION` (zona en solo lista: nadie se corta) o `REAL` */
  modo: ModoLoteCorte;
  /** Estado del lote */
  estado: EstadoLoteCorte;
  /** Conteo de clientes por estado */
  renglones: ConteoRenglonesResponseDto;
  /** Quien lo creó; null si fue la jornada */
  creadoPorId: number | null;
  /** Su nombre */
  creadoPor: ReferenciaResponseDto | null;
  /** Quien lo aprobó; null si nació aprobado (zona automática) */
  aprobadoPorId: number | null;
  /** Su nombre */
  aprobadoPor: ReferenciaResponseDto | null;
  /** Cuándo se aprobó (ISO 8601) */
  aprobadoEn: string | null;
  /** Inicio de la ejecución (ISO 8601) */
  ejecucionIniciadaEn: string | null;
  /** Fin de la ejecución (ISO 8601) */
  ejecucionTerminadaEn: string | null;
  /** Cuándo se canceló (ISO 8601) */
  canceladoEn: string | null;
  /** Cuándo se armó (ISO 8601) */
  creadoEn: string;
}

export class RenglonCorteResponseDto {
  /** Id del renglón */
  id: number;
  /** Caso de mora */
  casoMoraId: number;
  /** Cliente */
  cliente: ReferenciaResponseDto;
  /** Router de su cuenta PPPoE */
  router: ReferenciaResponseDto | null;
  /** Cuenta PPPoE que se cortaría */
  cuentaPppoeId: number | null;
  /** Estado del renglón */
  estado: EstadoRenglonCorte;
  /** Facturas vencidas */
  facturasVencidas: number;
  /** Monto vencido */
  montoVencido: number;
  /** `true` si el aviso de mora no se pudo entregar */
  sinAviso: boolean;
  /** Intentos de corte */
  intentos: number;
  /** Operación PPPoE del corte */
  pppoeOperacionId: number | null;
  /** Código de por qué no se cortó */
  errorCodigo: string | null;
  /** Explicación para la pantalla */
  errorMensaje: string | null;
  /** Quien lo excluyó */
  excluidoPorId: number | null;
  /** Su nombre */
  excluidoPor: ReferenciaResponseDto | null;
  /** Cuándo se excluyó (ISO 8601) */
  excluidoEn: string | null;
  /** Por qué se excluyó */
  motivoExclusion: string | null;
}

export class EventoLoteCorteResponseDto {
  /** Id del evento */
  id: number;
  /** Qué pasó */
  tipo: TipoEventoLoteCorte;
  /** Renglón al que se refiere */
  renglonCorteId: number | null;
  /** Quien lo hizo; null si fue la jornada */
  usuarioId: number | null;
  /** Su nombre */
  usuario: ReferenciaResponseDto | null;
  /** Conteos o motivo */
  detalle: Record<string, unknown> | null;
  /** Cuándo (ISO 8601) */
  creadoEn: string;
}

export class LoteCorteDetalleResponseDto extends LoteCorteResponseDto {
  /** Quien lo ejecutó */
  ejecutadoPorId: number | null;
  /** Su nombre */
  ejecutadoPor: ReferenciaResponseDto | null;
  /** Quien lo canceló */
  canceladoPorId: number | null;
  /** Su nombre */
  canceladoPor: ReferenciaResponseDto | null;
  /** Por qué se canceló */
  motivoCancelacion: string | null;
  /** Un renglón por cliente, en el orden en que se armó */
  detalleRenglones: RenglonCorteResponseDto[];
  /** Bitácora, del más antiguo al más nuevo */
  eventos: EventoLoteCorteResponseDto[];
}

export class ContadoresLotesResponseDto {
  /** Lotes por estado (todos, con 0 si no hay) */
  porEstado: Record<EstadoLoteCorte, number>;
  /** Todos los estados */
  total: number;
  /** `false`: el corte está apagado en el servidor y aprobar no corta */
  corteActivo: boolean;
}
