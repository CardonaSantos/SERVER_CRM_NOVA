import { Injectable } from '@nestjs/common';

import { PrismaTransaccional } from 'src/common/transaccion/prisma-transaccional.service';

import { ContratoRepositoryPort } from '../../domain/ports/contrato-repository.port';
import { ContratoVista } from '../../domain/read-models/documento.read-model';

@Injectable()
export class ContratoPrismaRepository implements ContratoRepositoryPort {
  constructor(private readonly transaccional: PrismaTransaccional) {}

  private get db() {
    return this.transaccional.cliente;
  }

  async creditoExiste(creditoId: number): Promise<boolean> {
    const credito = await this.db.credito.findUnique({
      where: { id: creditoId },
      select: { id: true },
    });
    return credito !== null;
  }

  async bloquearCredito(creditoId: number): Promise<void> {
    await this.db
      .$queryRaw`SELECT id FROM "Credito" WHERE id = ${creditoId} FOR UPDATE`;
  }

  findByCredito(creditoId: number): Promise<ContratoVista | null> {
    return this.db.creditoContrato.findUnique({ where: { creditoId } });
  }

  create(
    creditoId: number,
    contenido: string,
    version: string,
  ): Promise<ContratoVista> {
    return this.db.creditoContrato.create({
      data: { creditoId, contenido, version },
    });
  }

  async deleteByCredito(creditoId: number): Promise<boolean> {
    const { count } = await this.db.creditoContrato.deleteMany({
      where: { creditoId },
    });
    return count > 0;
  }
}
