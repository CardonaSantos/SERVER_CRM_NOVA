import { TicketReportePrioridad } from '../../enums/ticket-report/ticket-reporte-prioridad.enum';

/**
 * Horas en las que se espera resolver un ticket según su prioridad.
 * Son los mismos objetivos que usaba el reporte diario anterior.
 */
export const TICKET_SLA_HORAS: Record<TicketReportePrioridad, number> = {
  [TicketReportePrioridad.URGENTE]: 4,
  [TicketReportePrioridad.ALTA]: 8,
  [TicketReportePrioridad.MEDIA]: 24,
  [TicketReportePrioridad.BAJA]: 48,
};

/** De más urgente a menos: así se ordena la tabla. */
export const TICKET_SLA_ORDEN: TicketReportePrioridad[] = [
  TicketReportePrioridad.URGENTE,
  TicketReportePrioridad.ALTA,
  TicketReportePrioridad.MEDIA,
  TicketReportePrioridad.BAJA,
];

export interface TicketReporteSlaRow {
  prioridad: TicketReportePrioridad;

  objetivoHoras: number;

  totalTickets: number;

  finalizados: number;

  /** Finalizados con tiempo total registrado: son los que se miden. */
  conTiempo: number;

  promedioMinutos: number | null;

  minimoMinutos: number | null;

  maximoMinutos: number | null;

  cumplen: number;

  /** Fracción 0–1 de los medidos que cumplen; null si no hay ninguno. */
  porcentajeCumple: number | null;
}
