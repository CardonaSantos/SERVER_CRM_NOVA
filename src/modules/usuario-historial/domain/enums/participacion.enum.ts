/** Qué tuvo que ver el usuario con un registro. */
export enum Participacion {
  /** Técnico principal del ticket, o técnico de una instalación o desinstalación. */
  TECNICO = 'TECNICO',
  APOYO = 'APOYO',
  CREADOR = 'CREADOR',
  ASESOR = 'ASESOR',
  COMPLETADOR = 'COMPLETADOR',
  SOLICITANTE = 'SOLICITANTE',
  EJECUTOR = 'EJECUTOR',
}
