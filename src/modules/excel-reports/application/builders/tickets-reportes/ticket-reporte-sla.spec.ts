import { TicketReporteDataBuilder } from './ticket-reporte-data.builder';

import { TicketReporteEstado } from '../../../domain/enums/ticket-report/ticket-report-estado';
import { TicketReportePrioridad } from '../../../domain/enums/ticket-report/ticket-reporte-prioridad.enum';
import type { TicketReporteRow } from '../../../domain/read-models/tickets-reporte/ticket-reporte-row';

function ticket(parcial: Partial<TicketReporteRow>): TicketReporteRow {
  return {
    ticketId: 1,
    estado: TicketReporteEstado.RESUELTA,
    prioridad: TicketReportePrioridad.URGENTE,
    participantes: [],
    tiempoTotalMinutos: 60,
    ...parcial,
  } as TicketReporteRow;
}

describe('TicketReporteDataBuilder.buildSla', () => {
  it('mide solo los finalizados con tiempo y compara contra el objetivo de su prioridad', () => {
    const sla = TicketReporteDataBuilder.buildSla([
      ticket({ ticketId: 1, tiempoTotalMinutos: 120 }), // urgente 4 h: cumple
      ticket({ ticketId: 2, tiempoTotalMinutos: 300 }), // urgente: 5 h, no cumple
      ticket({ ticketId: 3, estado: TicketReporteEstado.ABIERTA }), // abierto: no se mide
      ticket({ ticketId: 4, tiempoTotalMinutos: null }), // sin tiempo: no se mide
      ticket({ ticketId: 5, prioridad: TicketReportePrioridad.BAJA, tiempoTotalMinutos: 2000 }), // 33 h de 48: cumple
    ]);

    expect(sla.map((fila) => fila.prioridad)).toEqual(['URGENTE', 'ALTA', 'MEDIA', 'BAJA']);
    const urgente = sla[0];
    expect(urgente).toMatchObject({ totalTickets: 4, finalizados: 3, conTiempo: 2, cumplen: 1, porcentajeCumple: 0.5, minimoMinutos: 120, maximoMinutos: 300 });
    expect(sla[1].porcentajeCumple).toBeNull();
    expect(sla[3]).toMatchObject({ cumplen: 1, porcentajeCumple: 1 });
  });
});
