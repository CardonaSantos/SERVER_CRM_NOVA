import {
  EstadoLoteCorte,
  EstadoRenglonCorte,
  ModoLoteCorte,
  OrigenLoteCorte,
  TipoEventoLoteCorte,
} from '../enums/lote-corte.enum';
import { OrdenLotesCorte } from '../enums/orden-cobranza.enum';
import { Referencia } from './caso-mora.read-model';

export type LoteCorteFiltros = {
  estados?: EstadoLoteCorte[];
  modo?: ModoLoteCorte;
  zonaId?: number;
  /** `YYYY-MM-DD`: fecha de la jornada del lote. */
  desde?: string;
  hasta?: string;
  sortBy?: OrdenLotesCorte;
  sortDir?: 'asc' | 'desc';
};

/** Cuántos renglones hay en cada estado; calculado al leer. */
export type ConteoRenglones = {
  total: number;
  porEstado: Record<EstadoRenglonCorte, number>;
  /** Suma vencida de los clientes que no se excluyeron ni se omitieron. */
  montoVencido: number;
};

export type FiltrosContadoresLotes = Pick<
  LoteCorteFiltros,
  'modo' | 'zonaId' | 'desde' | 'hasta'
>;

export type ContadoresLotes = {
  porEstado: Record<EstadoLoteCorte, number>;
  total: number;
};

export type LoteCorteListItem = {
  id: number;
  zona: Referencia;
  /** `YYYY-MM-DD`. */
  fechaOperativa: string;
  origen: OrigenLoteCorte;
  modo: ModoLoteCorte;
  estado: EstadoLoteCorte;
  renglones: ConteoRenglones;
  creadoPorId: number | null;
  creadoPor: Referencia | null;
  aprobadoPorId: number | null;
  aprobadoPor: Referencia | null;
  aprobadoEn: Date | null;
  ejecucionIniciadaEn: Date | null;
  ejecucionTerminadaEn: Date | null;
  canceladoEn: Date | null;
  creadoEn: Date;
};

export type RenglonCorteItem = {
  id: number;
  casoMoraId: number;
  cliente: Referencia;
  router: Referencia | null;
  cuentaPppoeId: number | null;
  estado: EstadoRenglonCorte;
  facturasVencidas: number;
  montoVencido: number;
  sinAviso: boolean;
  intentos: number;
  pppoeOperacionId: number | null;
  errorCodigo: string | null;
  errorMensaje: string | null;
  excluidoPorId: number | null;
  excluidoPor: Referencia | null;
  excluidoEn: Date | null;
  motivoExclusion: string | null;
};

export type EventoLoteCorteItem = {
  id: number;
  tipo: TipoEventoLoteCorte;
  renglonCorteId: number | null;
  usuarioId: number | null;
  usuario: Referencia | null;
  /** Conteos o motivo; sin datos personales. */
  detalle: Record<string, unknown> | null;
  creadoEn: Date;
};

export type LoteCorteDetalle = LoteCorteListItem & {
  ejecutadoPorId: number | null;
  ejecutadoPor: Referencia | null;
  canceladoPorId: number | null;
  canceladoPor: Referencia | null;
  motivoCancelacion: string | null;
  /** Por cliente, en el orden en que se armaron. */
  detalleRenglones: RenglonCorteItem[];
  /** Bitácora, del más antiguo al más nuevo. */
  eventos: EventoLoteCorteItem[];
};
