import {
  EstadoAvisoMora,
  EstadoCasoMora,
  MotivoCierreCasoMora,
} from '../enums/caso-mora.enum';

export type CasoMoraProps = {
  id: number | null;
  clienteId: number;
  facturacionZonaId: number;
  estado: EstadoCasoMora;
  facturasVencidas: number;
  montoVencido: number;
  facturaMasAntiguaId: number | null;
  umbralAplicado: number;
  diasGraciaAplicados: number;
  estadoAviso: EstadoAvisoMora;
  avisoEnviadoEn: Date | null;
  avisoPrimerIntentoEn: Date | null;
  /** `YYYY-MM-DD` (Guatemala). */
  cortarDesde: string | null;
  suspendidoEn: Date | null;
  cerradoEn: Date | null;
  motivoCierre: MotivoCierreCasoMora | null;
  cerradoPorId: number | null;
  comentarioCierre: string | null;
  creadoEn: Date;
  actualizadoEn: Date;
};

export type AbrirCasoMoraProps = {
  clienteId: number;
  facturacionZonaId: number;
  facturasVencidas: number;
  montoVencido: number;
  facturaMasAntiguaId: number | null;
  /** Facturas vencidas de la zona hoy. */
  umbral: number;
  /** Días de gracia de la zona hoy. */
  diasGracia: number;
  /** Zona en solo lista: sin aviso real. */
  simulado: boolean;
  /** `YYYY-MM-DD` de la jornada que lo detecta. */
  fechaOperativa: string;
};

export type CerrarCasoMoraProps = {
  motivo: MotivoCierreCasoMora;
  fecha: Date;
  /** null si lo cierra la jornada. */
  usuarioId: number | null;
  comentario: string | null;
};
