import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaTransaccional } from 'src/common/transaccion/prisma-transaccional.service';
import { LoteCorteEntity } from '../../domain/entities/lote-corte.entity';
import { RenglonCorteEntity } from '../../domain/entities/renglon-corte.entity';
import { CobranzaLoteYaArmadoError } from '../../domain/errors/cobranza.errors';
import {
  LoteCorteCreado,
  LoteCorteRepositoryPort,
} from '../../domain/ports/lote-corte-repository.port';
import { CobranzaPrismaMapper } from './cobranza-prisma.mapper';

@Injectable()
export class LoteCortePrismaRepository implements LoteCorteRepositoryPort {
  constructor(private readonly transaccional: PrismaTransaccional) {}

  private get db() {
    return this.transaccional.cliente;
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
