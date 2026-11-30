import {
  EstadoLoteCorte,
  EstadoRenglonCorte,
  ModoLoteCorte,
  OrigenLoteCorte,
} from '../enums/lote-corte.enum';

export type LoteCorteProps = {
  id: number | null;
  facturacionZonaId: number;
  /** `YYYY-MM-DD` (Guatemala). */
  fechaOperativa: string;
  origen: OrigenLoteCorte;
  modo: ModoLoteCorte;
  estado: EstadoLoteCorte;
  creadoPorId: number | null;
  aprobadoPorId: number | null;
  aprobadoEn: Date | null;
  ejecutadoPorId: number | null;
  ejecucionIniciadaEn: Date | null;
  ejecucionTerminadaEn: Date | null;
  canceladoPorId: number | null;
  canceladoEn: Date | null;
  motivoCancelacion: string | null;
  creadoEn: Date;
  actualizadoEn: Date;
};

export type ArmarLoteCorteProps = {
  facturacionZonaId: number;
  fechaOperativa: string;
  origen: OrigenLoteCorte;
  modo: ModoLoteCorte;
  /** Zona en automático: el lote nace aprobado. */
  automatico: boolean;
  creadoPorId: number | null;
};

export type RenglonCorteProps = {
  id: number | null;
  loteCorteId: number | null;
  casoMoraId: number;
  clienteId: number;
  accesoInternetId: number | null;
  cuentaPppoeId: number | null;
  mikrotikRouterId: number | null;
  estado: EstadoRenglonCorte;
  facturasVencidas: number;
  montoVencido: number;
  sinAviso: boolean;
  intentos: number;
  pppoeOperacionId: number | null;
  errorCodigo: string | null;
  errorMensaje: string | null;
  excluidoPorId: number | null;
  excluidoEn: Date | null;
  motivoExclusion: string | null;
  creadoEn: Date;
  actualizadoEn: Date;
};
