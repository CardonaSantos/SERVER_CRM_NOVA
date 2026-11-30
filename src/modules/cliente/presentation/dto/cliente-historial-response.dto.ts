import { TipoCambioCliente } from '../../domain/enums/tipo-cambio-cliente.enum';

export class ExclusionCorteClienteResponseDto {
  /** Id del cliente */
  clienteId: number;
  /** Si está excluido del corte automático */
  excluido: boolean;
  /** Por qué se le excluyó */
  motivo: string | null;
  /** Usuario que lo excluyó */
  excluidoPorId: number | null;
  /** Desde cuándo (ISO 8601) */
  excluidoEn: string | null;
}

export class HistorialEstadoClienteResponseDto {
  /** Id del renglón */
  id: number;
  /** Qué cambió */
  tipoCambio: TipoCambioCliente;
  /** Estado de servicio antes */
  estadoAnterior: string | null;
  /** Estado de servicio después */
  estadoNuevo: string | null;
  /** Eliminado antes (solo en bajas y restauraciones) */
  eliminadoAnterior: boolean | null;
  /** Eliminado después */
  eliminadoNuevo: boolean | null;
  /** WhatsApp activo antes */
  whatsappActivoAnterior: boolean | null;
  /** WhatsApp activo después */
  whatsappActivoNuevo: boolean | null;
  /** Por qué (en una suspensión, el motivo que se dio) */
  motivo: string | null;
  /** Detalle del sistema */
  descripcion: string | null;
  /** Quién lo hizo; null si fue automático */
  cambiadoPor: { id: number; nombre: string } | null;
  /** Cuándo (ISO 8601) */
  creadoEn: string;
}
