export interface PppoeAccesoRow {
  metodoAutenticacion: string;

  tecnologia: string;

  estado: string;
}

export interface PppoeCuentaRow {
  usuario: string;

  estado: string;

  ultimaSincronizacionEn: Date | null;

  ultimoError: string | null;

  actualizadoEn: Date;
}

/** Cliente con sus accesos y cuentas vigentes (se descartan BAJA, ELIMINADA y CANCELADA). */
export interface PppoeClienteRow {
  clienteId: number;

  nombre: string;

  telefono: string | null;

  zona: string | null;

  sector: string | null;

  plan: string | null;

  estadoCliente: string;

  estadoCobranza: string;

  eliminado: boolean;

  desinstalado: boolean;

  fechaInstalacion: Date | null;

  /** Router del sistema anterior (Mikrotik directo), si lo tiene. */
  routerLegado: string | null;

  accesos: PppoeAccesoRow[];

  cuentas: PppoeCuentaRow[];
}

export type PppoeSituacionSinCuenta =
  | 'SIN_ACCESO'
  | 'ACCESO_PPPOE_SIN_CUENTA'
  | 'ACCESO_OTRO_METODO';

export type PppoeHallazgoTipo =
  | 'CUENTA_ACTIVA_CLIENTE_NO_ACTIVO'
  | 'CUENTA_SUSPENDIDA_CLIENTE_ACTIVO'
  | 'CUENTA_CON_ERROR'
  | 'CUENTA_ATASCADA';

// =====================================================
// RESULTADO
// =====================================================

export interface PppoeReporteMetadata {
  generadoEn: Date;

  zonaIds: number[];

  sectorIds: number[];

  estadosCliente: string[];
}

export interface PppoeReporteResumen {
  clientesRevisados: number;

  conCuentaVigente: number;

  sinCuenta: number;

  porcentajeConCuenta: number;

  sinCuentaActivos: number;

  sinCuentaConRouterLegado: number;

  hallazgos: number;
}

export interface PppoeSituacionRow {
  situacion: PppoeSituacionSinCuenta;

  clientes: number;
}

export interface PppoeZonaRow {
  zona: string;

  clientes: number;

  conCuenta: number;

  sinCuenta: number;

  porcentajeConCuenta: number;

  hallazgos: number;
}

export interface PppoeHallazgoResumenRow {
  tipo: PppoeHallazgoTipo;

  cantidad: number;
}

export interface PppoeSinCuentaRow {
  clienteId: number;

  nombre: string;

  telefono: string | null;

  zona: string | null;

  sector: string | null;

  plan: string | null;

  estadoCliente: string;

  estadoCobranza: string;

  situacion: PppoeSituacionSinCuenta;

  metodoAcceso: string | null;

  tecnologia: string | null;

  routerLegado: string | null;

  fechaInstalacion: Date | null;
}

export interface PppoeHallazgoRow {
  tipo: PppoeHallazgoTipo;

  clienteId: number;

  nombre: string;

  zona: string | null;

  estadoCliente: string;

  estadoCobranza: string;

  eliminado: boolean;

  usuario: string;

  estadoCuenta: string;

  ultimaSincronizacionEn: Date | null;

  ultimoError: string | null;

  actualizadoEn: Date;
}

export interface PppoeReporteData {
  metadata: PppoeReporteMetadata;

  resumen: PppoeReporteResumen;

  situaciones: PppoeSituacionRow[];

  hallazgosPorTipo: PppoeHallazgoResumenRow[];

  zonas: PppoeZonaRow[];

  sinCuenta: PppoeSinCuentaRow[];

  hallazgos: PppoeHallazgoRow[];
}
