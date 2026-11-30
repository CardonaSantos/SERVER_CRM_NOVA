import { LoteCorteEntity } from '../entities/lote-corte.entity';
import { RenglonCorteEntity } from '../entities/renglon-corte.entity';

export const LOTE_CORTE_REPOSITORY = Symbol('LOTE_CORTE_REPOSITORY');

export type LoteCorteCreado = {
  loteId: number;
  /** En el mismo orden que los renglones recibidos. */
  renglonIds: number[];
};

export interface LoteCorteRepositoryPort {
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
