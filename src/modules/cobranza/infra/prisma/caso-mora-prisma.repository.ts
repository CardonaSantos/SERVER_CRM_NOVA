import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaTransaccional } from 'src/common/transaccion/prisma-transaccional.service';
import { CasoMoraEntity } from '../../domain/entities/caso-mora.entity';
import { EstadoCasoMora } from '../../domain/enums/caso-mora.enum';
import {
  CobranzaCasoEstadoInvalidoError,
  CobranzaCasoYaAbiertoError,
} from '../../domain/errors/cobranza.errors';
import { CasoMoraRepositoryPort } from '../../domain/ports/caso-mora-repository.port';
import { CobranzaPrismaMapper } from './cobranza-prisma.mapper';

const ESTADOS_ABIERTOS = ['ABIERTO', 'EN_COLA', 'SUSPENDIDO'] as const;

@Injectable()
export class CasoMoraPrismaRepository implements CasoMoraRepositoryPort {
  constructor(private readonly transaccional: PrismaTransaccional) {}

  private get db() {
    return this.transaccional.cliente;
  }

  async crear(caso: CasoMoraEntity): Promise<CasoMoraEntity> {
    try {
      const r = await this.db.casoMora.create({
        data: CobranzaPrismaMapper.casoToCreate(caso),
      });
      return CobranzaPrismaMapper.casoToDomain(r);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new CobranzaCasoYaAbiertoError();
      }
      throw error;
    }
  }

  async guardar(
    caso: CasoMoraEntity,
    estadoEsperado: EstadoCasoMora,
  ): Promise<void> {
    const { count } = await this.db.casoMora.updateMany({
      where: { id: caso.id!, estado: estadoEsperado },
      data: CobranzaPrismaMapper.casoToUpdate(caso),
    });
    if (count === 0) throw new CobranzaCasoEstadoInvalidoError();
  }

  async findById(id: number): Promise<CasoMoraEntity | null> {
    const r = await this.db.casoMora.findUnique({ where: { id } });
    return r && CobranzaPrismaMapper.casoToDomain(r);
  }

  async abiertosDeZona(zonaId: number): Promise<CasoMoraEntity[]> {
    const records = await this.db.casoMora.findMany({
      where: {
        facturacionZonaId: zonaId,
        estado: { in: ['ABIERTO', 'EN_COLA'] },
      },
      orderBy: { id: 'asc' },
    });
    return records.map((r) => CobranzaPrismaMapper.casoToDomain(r));
  }

  async suspendidos(): Promise<CasoMoraEntity[]> {
    const records = await this.db.casoMora.findMany({
      where: { estado: 'SUSPENDIDO' },
      orderBy: { id: 'asc' },
    });
    return records.map((r) => CobranzaPrismaMapper.casoToDomain(r));
  }

  async clientesConCasoAbierto(
    clienteIds: readonly number[],
  ): Promise<Set<number>> {
    if (clienteIds.length === 0) return new Set();
    const records = await this.db.casoMora.findMany({
      where: {
        clienteId: { in: [...clienteIds] },
        estado: { in: [...ESTADOS_ABIERTOS] },
      },
      select: { clienteId: true },
    });
    return new Set(records.map((r) => r.clienteId));
  }
}
