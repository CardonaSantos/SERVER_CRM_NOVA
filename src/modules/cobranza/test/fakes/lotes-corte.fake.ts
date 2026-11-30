import { LoteCorteEntity } from '../../domain/entities/lote-corte.entity';
import { RenglonCorteEntity } from '../../domain/entities/renglon-corte.entity';
import { OrigenLoteCorte } from '../../domain/enums/lote-corte.enum';
import { CobranzaLoteYaArmadoError } from '../../domain/errors/cobranza.errors';
import {
  LoteCorteCreado,
  LoteCorteRepositoryPort,
} from '../../domain/ports/lote-corte-repository.port';
import {
  LoteCorteProps,
  RenglonCorteProps,
} from '../../domain/props/lote-corte.props';

/** Lotes y renglones en memoria. */
export class LotesCorteFake implements LoteCorteRepositoryPort {
  lotes: LoteCorteProps[] = [];
  renglones: RenglonCorteProps[] = [];

  async existeLoteDeJornada(
    zonaId: number,
    fechaOperativa: string,
  ): Promise<boolean> {
    return this.lotes.some(
      (l) =>
        l.facturacionZonaId === zonaId &&
        l.fechaOperativa === fechaOperativa &&
        l.origen === OrigenLoteCorte.CRON,
    );
  }

  async crear(
    lote: LoteCorteEntity,
    renglones: readonly RenglonCorteEntity[],
  ): Promise<LoteCorteCreado> {
    const p = lote.toPrimitives();
    if (await this.existeLoteDeJornada(p.facturacionZonaId, p.fechaOperativa)) {
      throw new CobranzaLoteYaArmadoError();
    }
    const loteId = this.lotes.length + 1;
    this.lotes.push({ ...p, id: loteId });
    const renglonIds = renglones.map((r) => {
      const id = this.renglones.length + 1;
      this.renglones.push({ ...r.toPrimitives(), id, loteCorteId: loteId });
      return id;
    });
    return { loteId, renglonIds };
  }

  delLote(loteId: number): RenglonCorteProps[] {
    return this.renglones.filter((r) => r.loteCorteId === loteId);
  }
}
