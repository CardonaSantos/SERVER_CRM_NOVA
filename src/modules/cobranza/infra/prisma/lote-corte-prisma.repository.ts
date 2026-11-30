import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaTransaccional } from 'src/common/transaccion/prisma-transaccional.service';
import { LoteCorteEntity } from '../../domain/entities/lote-corte.entity';
import { RenglonCorteEntity } from '../../domain/entities/renglon-corte.entity';
import {
  EstadoLoteCorte,
  EstadoRenglonCorte,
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
import { CobranzaPrismaMapper } from './cobranza-prisma.mapper';

const ABIERTOS = [
  'PENDIENTE_APROBACION',
  'APROBADO',
  'EN_EJECUCION',
  'COMPLETADO_CON_PENDIENTES',
] as const;

@Injectable()
export class LoteCortePrismaRepository implements LoteCorteRepositoryPort {
  constructor(private readonly transaccional: PrismaTransaccional) {}

  private get db() {
    return this.transaccional.cliente;
  }

  async findById(loteId: number): Promise<LoteCorteEntity | null> {
    const r = await this.db.loteCorte.findUnique({ where: { id: loteId } });
    return r && CobranzaPrismaMapper.loteToDomain(r);
  }

  async renglones(loteId: number): Promise<RenglonCorteEntity[]> {
    const records = await this.db.renglonCorte.findMany({
      where: { loteCorteId: loteId },
      orderBy: { id: 'asc' },
    });
    return records.map((r) => CobranzaPrismaMapper.renglonToDomain(r));
  }

  async guardar(
    lote: LoteCorteEntity,
    estadoEsperado: EstadoLoteCorte,
  ): Promise<void> {
    const { count } = await this.db.loteCorte.updateMany({
      where: { id: lote.id!, estado: estadoEsperado },
      data: CobranzaPrismaMapper.loteToUpdate(lote),
    });
    if (count === 0) throw new CobranzaLoteEstadoInvalidoError();
  }

  async guardarRenglon(
    renglon: RenglonCorteEntity,
    estadoEsperado: EstadoRenglonCorte,
  ): Promise<void> {
    const { count } = await this.db.renglonCorte.updateMany({
      where: { id: renglon.id!, estado: estadoEsperado },
      data: CobranzaPrismaMapper.renglonToUpdate(renglon),
    });
    if (count === 0) throw new CobranzaRenglonEstadoInvalidoError();
  }

  async registrarEvento(evento: EventoLoteCorteNuevo): Promise<void> {
    await this.db.loteCorteEvento.create({
      data: {
        loteCorteId: evento.loteId,
        tipo: evento.tipo,
        usuarioId: evento.usuarioId,
        renglonCorteId: evento.renglonCorteId ?? null,
        detalle: evento.detalle ?? undefined,
        creadoEn: evento.fecha,
      },
    });
  }

  async abiertosDeZona(zonaId: number): Promise<LoteCorteEntity[]> {
    const records = await this.db.loteCorte.findMany({
      where: { facturacionZonaId: zonaId, estado: { in: [...ABIERTOS] } },
      orderBy: { id: 'asc' },
    });
    return records.map((r) => CobranzaPrismaMapper.loteToDomain(r));
  }

  async zonasConLotesAbiertos(): Promise<number[]> {
    const records = await this.db.loteCorte.findMany({
      where: { estado: { in: [...ABIERTOS] } },
      select: { facturacionZonaId: true },
      distinct: ['facturacionZonaId'],
    });
    return records.map((r) => r.facturacionZonaId);
  }

  async existeLoteDeJornada(
    zonaId: number,
    fechaOperativa: string,
  ): Promise<boolean> {
    const lote = await this.db.loteCorte.findFirst({
      where: {
        facturacionZonaId: zonaId,
        fechaOperativa: CobranzaPrismaMapper.deFecha(fechaOperativa)!,
        origen: 'CRON',
      },
      select: { id: true },
    });
    return lote !== null;
  }

  async crear(
    lote: LoteCorteEntity,
    renglones: readonly RenglonCorteEntity[],
  ): Promise<LoteCorteCreado> {
    try {
      const { id: loteId } = await this.db.loteCorte.create({
        data: CobranzaPrismaMapper.loteToCreate(lote),
        select: { id: true },
      });
      const creados = await this.db.renglonCorte.createManyAndReturn({
        data: renglones.map((r) =>
          CobranzaPrismaMapper.renglonToCreate(r, loteId),
        ),
        select: { id: true, casoMoraId: true },
      });
      const porCaso = new Map(creados.map((c) => [c.casoMoraId, c.id]));

      const porEstado: Record<string, number> = {};
      for (const r of renglones)
        porEstado[r.estado] = (porEstado[r.estado] ?? 0) + 1;
      await this.db.loteCorteEvento.create({
        data: {
          loteCorteId: loteId,
          tipo: 'CREADO',
          usuarioId: lote.toPrimitives().creadoPorId,
          detalle: { renglones: renglones.length, porEstado },
          creadoEn: lote.toPrimitives().creadoEn,
        },
      });

      return {
        loteId,
        renglonIds: renglones.map((r) => porCaso.get(r.casoMoraId)!),
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new CobranzaLoteYaArmadoError();
      }
      throw error;
    }
  }
}
