/**
 * Lo que ve un técnico: los tickets que tiene asignados y los que él creó (para
 * seguirlos y comentarlos). Crear no asigna: iniciar y enviar a revisión siguen
 * siendo solo de los asignados, y las metas no cuentan a quien creó.
 */
export function esVisiblePara(
  usuarioId: number,
  ticket: { creadoPorId: number | null; asignados: number[] },
): boolean {
  return (
    ticket.creadoPorId === usuarioId || ticket.asignados.includes(usuarioId)
  );
}
