import { Injectable } from '@nestjs/common';
import { PrismaTransaccional } from 'src/common/transaccion/prisma-transaccional.service';
import { ComunicacionEntity } from '../../domain/entities/comunicacion.entity';
import { MotivoComunicacion } from '../../domain/enums/comunicacion.enum';
import {
  ComunicacionEncolada,
  ComunicacionRepositoryPort,
} from '../../domain/ports/comunicacion-repository.port';
import { ComunicacionPrismaMapper } from './comunicacion-prisma.mapper';

/** Veces que se intenta tomar la siguiente si otro despacho se la llevó antes. */
const INTENTOS_PARA_TOMAR = 3;

@Injectable()
export class ComunicacionPrismaRepository
  implements ComunicacionRepositoryPort
{
  constructor(private readonly transaccional: PrismaTransaccional) {}

  private get db() {
    return this.transaccional.cliente;
  }

  async encolar(
    comunicacion: ComunicacionEntity,
  ): Promise<ComunicacionEncolada> {
    const datos = ComunicacionPrismaMapper.toCreatePersistence(comunicacion);
    // ON CONFLICT DO NOTHING: una clave repetida no aborta la transacción.
    const { count } = await this.db.comunicacionCliente.createMany({
      data: [datos],
      skipDuplicates: true,
    });
    const guardada = await this.db.comunicacionCliente.findUniqueOrThrow({
      where: { claveIdempotencia: datos.claveIdempotencia },
      select: { id: true, clienteId: true, tipo: true },
    });
    return {
      id: guardada.id,
      clienteId: guardada.clienteId,
      tipo: ComunicacionPrismaMapper.tipo(guardada.tipo),
      creada: count === 1,
    };
  }

  async tomarSiguiente(ahora: Date): Promise<ComunicacionEntity | null> {
    for (let intento = 0; intento < INTENTOS_PARA_TOMAR; intento += 1) {
      const siguiente = await this.db.comunicacionCliente.findFirst({
        where: { estado: 'PENDIENTE', programadaPara: { lte: ahora } },
        orderBy: [{ programadaPara: 'asc' }, { id: 'asc' }],
        select: { id: true },
      });
      if (!siguiente) return null;

      // Solo la toma quien la cambia de PENDIENTE a ENVIANDO.
      const { count } = await this.db.comunicacionCliente.updateMany({
        where: { id: siguiente.id, estado: 'PENDIENTE' },
        data: { estado: 'ENVIANDO', actualizadoEn: ahora },
      });
      if (count === 1) {
        const record = await this.db.comunicacionCliente.findUniqueOrThrow({
          where: { id: siguiente.id },
        });
        return ComunicacionPrismaMapper.toDomain(record);
      }
    }
    return null;
  }

  async tomarPorId(
    id: number,
    ahora: Date,
  ): Promise<ComunicacionEntity | null> {
    const { count } = await this.db.comunicacionCliente.updateMany({
      where: { id, estado: 'PENDIENTE' },
      data: { estado: 'ENVIANDO', actualizadoEn: ahora },
    });
    if (count !== 1) return null;
    const record = await this.db.comunicacionCliente.findUniqueOrThrow({
      where: { id },
    });
    return ComunicacionPrismaMapper.toDomain(record);
  }

  async guardarResultado(comunicacion: ComunicacionEntity): Promise<boolean> {
    const { count } = await this.db.comunicacionCliente.updateMany({
      where: { id: comunicacion.id!, estado: 'ENVIANDO' },
      data: ComunicacionPrismaMapper.toUpdatePersistence(comunicacion),
    });
    return count === 1;
  }

  marcarAbandonadas(limite: Date, ahora: Date): Promise<number[]> {
    return this.transaccional.ejecutar(async () => {
      const filtro = {
        estado: 'ENVIANDO' as const,
        actualizadoEn: { lt: limite },
      };
      const filas = await this.db.comunicacionCliente.findMany({
        where: filtro,
        select: { id: true },
      });
      if (filas.length === 0) return [];
      const ids = filas.map((f) => f.id);
      await this.db.comunicacionCliente.updateMany({
        where: { ...filtro, id: { in: ids } },
        data: {
          estado: 'SIN_CONFIRMAR',
          motivoEstado: MotivoComunicacion.ENVIO_SIN_CONFIRMAR,
          actualizadoEn: ahora,
        },
      });
      return ids;
    });
  }

  async hayPorDespachar(ahora: Date, limiteAbandono: Date): Promise<boolean> {
    const fila = await this.db.comunicacionCliente.findFirst({
      where: {
        OR: [
          { estado: 'PENDIENTE', programadaPara: { lte: ahora } },
          { estado: 'ENVIANDO', actualizadoEn: { lt: limiteAbandono } },
        ],
      },
      select: { id: true },
    });
    return fila !== null;
  }
}
