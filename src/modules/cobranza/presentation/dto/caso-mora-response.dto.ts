import {
  EstadoAvisoMora,
  EstadoCasoMora,
  MotivoCierreCasoMora,
} from '../../domain/enums/caso-mora.enum';
import {
  EstadoRenglonCorte,
  ModoLoteCorte,
} from '../../domain/enums/lote-corte.enum';

export class ReferenciaResponseDto {
  /** Id */
  id: number;
  /** Nombre visible */
  nombre: string;
}

export class CasoMoraResponseDto {
  /** Id del caso */
  id: number;
  /** Cliente */
  cliente: ReferenciaResponseDto;
  /** Zona de facturación del caso */
  zona: ReferenciaResponseDto;
  /** `ABIERTO`, `EN_COLA`, `SUSPENDIDO`, `RESUELTO` o `CANCELADO` */
  estado: EstadoCasoMora;
  /** `PENDIENTE`, `ENVIADO`, `NO_ENTREGABLE` u `OMITIDO_SIMULACION` (zona en solo lista) */
  estadoAviso: EstadoAvisoMora;
  /** `true` si es de una zona en solo lista: no se avisó ni se cortará */
  simulado: boolean;
  /** Facturas vencidas al abrir el caso */
  facturasVencidas: number;
  /** Monto vencido al abrir el caso */
  montoVencido: number;
  /** Facturas vencidas que pedía la zona al abrir */
  umbralAplicado: number;
  /** Días de gracia que daba la zona al abrir */
  diasGraciaAplicados: number;
  /** Cuándo se envió el aviso de mora (ISO 8601) */
  avisoEnviadoEn: string | null;
  /** Primer intento del aviso que no se pudo entregar (ISO 8601) */
  avisoPrimerIntentoEn: string | null;
  /** Desde qué día puede entrar a un lote de corte (`YYYY-MM-DD`) */
  cortarDesde: string | null;
  /** Cuándo se suspendió (ISO 8601) */
  suspendidoEn: string | null;
  /** Cuándo se cerró (ISO 8601) */
  cerradoEn: string | null;
  /** Por qué se cerró */
  motivoCierre: MotivoCierreCasoMora | null;
  /** Cuándo se abrió (ISO 8601) */
  creadoEn: string;
}

export class RenglonDeCasoResponseDto {
  /** Id del renglón */
  id: number;
  /** Lote */
  loteCorteId: number;
  /** Jornada del lote (`YYYY-MM-DD`) */
  fechaLote: string;
  /** `SIMULACION` o `REAL` */
  modoLote: ModoLoteCorte;
  /** Estado del renglón */
  estado: EstadoRenglonCorte;
  /** Código de por qué no se cortó */
  errorCodigo: string | null;
}

export class CasoMoraDetalleResponseDto extends CasoMoraResponseDto {
  /** La factura vencida más antigua al abrir */
  facturaMasAntiguaId: number | null;
  /** Quien lo cerró; null si fue la jornada */
  cerradoPorId: number | null;
  /** Su nombre */
  cerradoPor: ReferenciaResponseDto | null;
  /** Motivo escrito al cancelarlo */
  comentarioCierre: string | null;
  /** Lotes en los que estuvo, del más nuevo al más antiguo */
  renglones: RenglonDeCasoResponseDto[];
}

export class CifraCasosResponseDto {
  /** Casos */
  cantidad: number;
  /** Suma vencida al abrirlos */
  montoVencido: number;
}

export class ContadoresCasosResponseDto {
  /** Por estado (todos, con 0 si no hay) */
  porEstado: Record<EstadoCasoMora, CifraCasosResponseDto>;
  /** Todos los estados */
  total: CifraCasosResponseDto;
}
