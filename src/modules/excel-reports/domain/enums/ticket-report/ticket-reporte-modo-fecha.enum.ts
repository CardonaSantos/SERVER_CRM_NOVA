/**
 * Qué día cuenta para decidir si un ticket entra al reporte.
 *
 * APERTURA: el ticket se abrió dentro del período (comportamiento original).
 * CIERRE: el ticket se resolvió o cerró dentro del período.
 * ACTUALIZACION: el ticket se modificó dentro del período.
 * ACTIVIDAD: pasó algo ese día: se abrió, cerró, actualizó, tuvo
 *   seguimiento o una asignación.
 */
export const TicketReporteModoFecha = {
  APERTURA: 'APERTURA',
  CIERRE: 'CIERRE',
  ACTUALIZACION: 'ACTUALIZACION',
  ACTIVIDAD: 'ACTIVIDAD',
} as const;

export type TicketReporteModoFecha =
  (typeof TicketReporteModoFecha)[keyof typeof TicketReporteModoFecha];
