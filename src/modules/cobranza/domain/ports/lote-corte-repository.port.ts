import { LoteCorteEntity } from '../entities/lote-corte.entity';
import { RenglonCorteEntity } from '../entities/renglon-corte.entity';
import {
  EstadoLoteCorte,
  EstadoRenglonCorte,
  TipoEventoLoteCorte,
} from '../enums/lote-corte.enum';

export const LOTE_CORTE_REPOSITORY = Symbol('LOTE_CORTE_REPOSITORY');

export type LoteCorteCreado = {
  loteId: number;
  /** En el mismo orden que los renglones recibidos. */
  renglonIds: number[];
};

export type EventoLoteCorteNuevo = {
  loteId: number;
  tipo: TipoEventoLoteCorte;
  /** null: lo hizo el sistema. */
  usuarioId: number | null;
  renglonCorteId?: number | null;
  /** Conteos o motivo; nunca datos personales. */
  detalle?: Record<string, string | number> | null;
  fecha: Date;
};

export interface LoteCorteRepositoryPort {
  findById(loteId: number): Promise<LoteCorteEntity | null>;

  /** Renglones del lote por id ascendente. */
  renglones(loteId: number): Promise<RenglonCorteEntity[]>;

  /**
   * Persiste el lote solo si sigue en `estadoEsperado`.
   * @throws CobranzaLoteEstadoInvalidoError si otro proceso lo cambió.
   */
  guardar(
    lote: LoteCorteEntity,
    estadoEsperado: EstadoLoteCorte,
  ): Promise<void>;

  /**
   * Persiste el renglón solo si sigue en `estadoEsperado`.
   * @throws CobranzaRenglonEstadoInvalidoError si otro proceso lo cambió.
   */
  guardarRenglon(
    renglon: RenglonCorteEntity,
    estadoEsperado: EstadoRenglonCorte,
  ): Promise<void>;

  registrarEvento(evento: EventoLoteCorteNuevo): Promise<void>;

  /**
   * Lotes de la zona sin terminar: pendientes de aprobación, aprobados, en
   * ejecución o con pendientes. Del más antiguo al más nuevo.
   */
  abiertosDeZona(zonaId: number): Promise<LoteCorteEntity[]>;

  /** Zonas que tienen algún lote sin terminar. */
  zonasConLotesAbiertos(): Promise<number[]>;

  /** Si la jornada ya armó el lote de esa zona y día. */
  existeLoteDeJornada(zonaId: number, fechaOperativa: string): Promise<boolean>;

  /**
   * Guarda el lote, sus renglones y el evento de creación (con conteos por
   * estado). Se une a la unidad de trabajo.
   * @throws CobranzaLoteYaArmadoError si la jornada ya armó el de esa zona y día.
   */
  crear(
    lote: LoteCorteEntity,
    renglones: readonly RenglonCorteEntity[],
  ): Promise<LoteCorteCreado>;
}
