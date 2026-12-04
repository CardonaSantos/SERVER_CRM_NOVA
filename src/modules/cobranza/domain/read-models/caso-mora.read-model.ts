import {
  EstadoAvisoMora,
  EstadoCasoMora,
  MotivoCierreCasoMora,
} from '../enums/caso-mora.enum';
import { EstadoRenglonCorte, ModoLoteCorte } from '../enums/lote-corte.enum';
import { OrdenCasosMora } from '../enums/orden-cobranza.enum';

export type CasoMoraFiltros = {
  estados?: EstadoCasoMora[];
  zonaId?: number;
  clienteId?: number;
  /** true: solo de zonas en solo lista; false: solo con aviso real. */
  simulados?: boolean;
  /** `YYYY-MM-DD`: fecha en que se abrió (días completos de Guatemala). */
  desde?: string;
  hasta?: string;
  /** Nombre o apellidos del cliente. */
  search?: string;
  sortBy?: OrdenCasosMora;
  sortDir?: 'asc' | 'desc';
};

export type Referencia = { id: number; nombre: string };

export type FiltrosContadoresCasos = Pick<
  CasoMoraFiltros,
  'zonaId' | 'clienteId' | 'simulados' | 'desde' | 'hasta' | 'search'
>;

export type CifraCasos = { cantidad: number; montoVencido: number };

export type ContadoresCasos = {
  porEstado: Record<EstadoCasoMora, CifraCasos>;
  total: CifraCasos;
};

export type CasoMoraListItem = {
  id: number;
  cliente: Referencia;
  zona: Referencia;
  estado: EstadoCasoMora;
  estadoAviso: EstadoAvisoMora;
  facturasVencidas: number;
  montoVencido: number;
  umbralAplicado: number;
  diasGraciaAplicados: number;
  avisoEnviadoEn: Date | null;
  avisoPrimerIntentoEn: Date | null;
  /** `YYYY-MM-DD`. */
  cortarDesde: string | null;
  suspendidoEn: Date | null;
  cerradoEn: Date | null;
  motivoCierre: MotivoCierreCasoMora | null;
  creadoEn: Date;
};

export type CasoMoraDetalle = CasoMoraListItem & {
  facturaMasAntiguaId: number | null;
  cerradoPorId: number | null;
  cerradoPor: Referencia | null;
  comentarioCierre: string | null;
  /** Lotes en los que estuvo, del más nuevo al más antiguo. */
  renglones: {
    id: number;
    loteCorteId: number;
    /** `YYYY-MM-DD`. */
    fechaLote: string;
    modoLote: ModoLoteCorte;
    estado: EstadoRenglonCorte;
    errorCodigo: string | null;
  }[];
};
