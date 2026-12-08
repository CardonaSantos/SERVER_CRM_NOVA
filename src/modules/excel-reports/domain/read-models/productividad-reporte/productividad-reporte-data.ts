export type ProductividadTrabajoTipo =
  | 'TICKET'
  | 'INSTALACION'
  | 'DESINSTALACION';

export type ProductividadRol = 'RESPONSABLE' | 'APOYO';

/** Un trabajo terminado por un técnico (un trabajo con dos técnicos da dos filas). */
export interface ProductividadTrabajoRow {
  tipo: ProductividadTrabajoTipo;

  trabajoId: number;

  tecnicoId: number;

  tecnicoNombre: string;

  rol: ProductividadRol;

  cliente: string | null;

  /** Título del ticket o tipo de instalación o desinstalación. */
  detalle: string | null;

  finalizadoEn: Date;

  /** Tiempo registrado para este técnico en el trabajo, en minutos. */
  tiempoMinutos: number | null;

  /** Del ticket: minutos entre que se abrió y se cerró. */
  tiempoTotalMinutos: number | null;

  /** Solo desinstalaciones. */
  equipoRecuperado: boolean | null;
}

export interface ProductividadTecnicoInfo {
  tecnicoId: number;

  nombre: string;
}

export interface ProductividadCargaRow {
  tecnicoId: number;

  ticketsAbiertos: number;
}

// =====================================================
// RESULTADO
// =====================================================

export interface ProductividadReporteMetadata {
  generadoEn: Date;

  desdeInclusivo: Date;

  hastaExclusivo: Date;

  tecnicoIds: number[];
}

export interface ProductividadReporteResumen {
  tecnicosConTrabajo: number;

  tecnicosSinActividad: number;

  totalTrabajos: number;

  tickets: number;

  instalaciones: number;

  desinstalaciones: number;

  promedioTrabajosPorTecnico: number;
}

export interface ProductividadTecnicoRow {
  tecnicoId: number;

  nombre: string;

  totalTrabajos: number;

  diasConTrabajo: number;

  trabajosPorDiaActivo: number;

  ticketsResueltos: number;

  ticketsComoResponsable: number;

  /** Promedio del tiempo registrado al técnico en sus tickets. */
  tiempoPromedioTicketMinutos: number | null;

  /** Promedio entre abrir y cerrar sus tickets. */
  resolucionPromedioMinutos: number | null;

  instalaciones: number;

  instalacionesComoResponsable: number;

  tiempoPromedioInstalacionMinutos: number | null;

  desinstalaciones: number;

  equiposRecuperados: number;

  porcentajeEquipoRecuperado: number;

  /** Tickets sin resolver asignados hoy: lo que tiene en la mesa. */
  ticketsAbiertosAhora: number;
}

export interface ProductividadReporteData {
  metadata: ProductividadReporteMetadata;

  resumen: ProductividadReporteResumen;

  tecnicos: ProductividadTecnicoRow[];

  trabajos: ProductividadTrabajoRow[];
}
