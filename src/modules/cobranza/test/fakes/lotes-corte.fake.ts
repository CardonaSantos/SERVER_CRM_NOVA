import { LoteCorteEntity } from '../../domain/entities/lote-corte.entity';
import { RenglonCorteEntity } from '../../domain/entities/renglon-corte.entity';
import {
  EstadoLoteCorte,
  EstadoRenglonCorte,
  OrigenLoteCorte,
} from '../../domain/enums/lote-corte.enum';
import {
  CobranzaLoteEstadoInvalidoError,
  CobranzaLoteYaArmadoError,
  CobranzaRenglonEstadoInvalidoError,
} from '../../domain/errors/cobranza.errors';
import {
  EventoLoteCorteNuevo,
  LoteCorteCreado,
  LoteCorteRepositoryPort,
} from '../../domain/ports/lote-corte-repository.port';
import {
  LoteCorteProps,
  RenglonCorteProps,
} from '../../domain/props/lote-corte.props';

const esAbierto = (estado: EstadoLoteCorte) =>
  estado !== EstadoLoteCorte.COMPLETADO && estado !== EstadoLoteCorte.CANCELADO;

/** Lotes y renglones en memoria. */
export class LotesCorteFake implements LoteCorteRepositoryPort {
  lotes: LoteCorteProps[] = [];
  filas: RenglonCorteProps[] = [];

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
      const id = this.filas.length + 1;
      this.filas.push({ ...r.toPrimitives(), id, loteCorteId: loteId });
      return id;
    });
    return { loteId, renglonIds };
  }

  eventos: EventoLoteCorteNuevo[] = [];

  async findById(loteId: number): Promise<LoteCorteEntity | null> {
    const l = this.lotes.find((x) => x.id === loteId);
    return l ? LoteCorteEntity.hydrate({ ...l }) : null;
  }

  async renglones(loteId: number): Promise<RenglonCorteEntity[]> {
    return this.delLote(loteId).map((r) =>
      RenglonCorteEntity.hydrate({ ...r }),
    );
  }

  async guardar(
    lote: LoteCorteEntity,
    estadoEsperado: EstadoLoteCorte,
  ): Promise<void> {
    const i = this.lotes.findIndex((l) => l.id === lote.id);
    if (i < 0 || this.lotes[i].estado !== estadoEsperado) {
      throw new CobranzaLoteEstadoInvalidoError();
    }
    this.lotes[i] = lote.toPrimitives();
  }

  async guardarRenglon(
    renglon: RenglonCorteEntity,
    estadoEsperado: EstadoRenglonCorte,
  ): Promise<void> {
    const i = this.filas.findIndex((r) => r.id === renglon.id);
    if (i < 0 || this.filas[i].estado !== estadoEsperado) {
      throw new CobranzaRenglonEstadoInvalidoError();
    }
    this.filas[i] = renglon.toPrimitives();
  }

  async registrarEvento(evento: EventoLoteCorteNuevo): Promise<void> {
    this.eventos.push(evento);
  }

  async abiertosDeZona(zonaId: number): Promise<LoteCorteEntity[]> {
    return this.lotes
      .filter((l) => l.facturacionZonaId === zonaId && esAbierto(l.estado))
      .map((l) => LoteCorteEntity.hydrate({ ...l }));
  }

  async zonasConLotesAbiertos(): Promise<number[]> {
    return [
      ...new Set(
        this.lotes
          .filter((l) => esAbierto(l.estado))
          .map((l) => l.facturacionZonaId),
      ),
    ];
  }

  fila(renglonId: number): RenglonCorteProps {
    return this.filas.find((r) => r.id === renglonId)!;
  }

  delLote(loteId: number): RenglonCorteProps[] {
    return this.filas.filter((r) => r.loteCorteId === loteId);
  }
}
