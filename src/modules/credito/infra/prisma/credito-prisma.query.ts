import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import {
  aDesplazamiento,
  crearResultadoPaginado,
  Paginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { PrismaService } from 'src/prisma/prisma.service';

import { EstadoCredito } from '../../domain/enums/credito.enum';
import { CreditoQueryPort } from '../../domain/ports/credito-query.port';
import {
  CreditoConCuotas,
  CreditoConPagos,
  CreditoFiltros,
} from '../../domain/read-models/credito.read-model';
import {
  CREDITO_INCLUDE_BASE,
  CREDITO_INCLUDE_DETALLE,
  CreditoPrismaMapper,
} from './credito-prisma.mapper';

@Injectable()
export class CreditoPrismaQuery implements CreditoQueryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(
    filtros: CreditoFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<CreditoConCuotas>> {
    const where: Prisma.CreditoWhereInput = {
      ...this.construirWhere(filtros),
      ...(filtros.estados?.length ? { estado: { in: filtros.estados } } : {}),
    };
    const dir = filtros.sortDir ?? 'desc';

    const [records, total] = await this.prisma.$transaction([
      this.prisma.credito.findMany({
        where,
        include: CREDITO_INCLUDE_BASE,
        orderBy: [{ creadoEn: dir }, { id: dir }],
        ...aDesplazamiento(paginacion),
      }),
      this.prisma.credito.count({ where }),
    ]);

    return crearResultadoPaginado(
      records.map((r) => CreditoPrismaMapper.aConCuotas(r)),
      total,
      paginacion,
    );
  }

  async contarPorEstado(
    filtros: Omit<CreditoFiltros, 'estados' | 'sortDir'>,
  ): Promise<Record<EstadoCredito, number>> {
    const grupos = await this.prisma.credito.groupBy({
      by: ['estado'],
      where: this.construirWhere(filtros),
      _count: { _all: true },
    });
    const conteo = Object.fromEntries(
      Object.values(EstadoCredito).map((e) => [e, 0]),
    ) as Record<EstadoCredito, number>;
    for (const g of grupos) conteo[g.estado as EstadoCredito] = g._count._all;
    return conteo;
  }

  async findById(id: number): Promise<CreditoConPagos | null> {
    const record = await this.prisma.credito.findUnique({
      where: { id },
      include: CREDITO_INCLUDE_DETALLE,
    });
    return record ? CreditoPrismaMapper.aConPagos(record) : null;
  }

  /** Búsqueda: nombre o apellidos del cliente, o el número del crédito. */
  private construirWhere(
    filtros: Pick<CreditoFiltros, 'clienteId' | 'search'>,
  ): Prisma.CreditoWhereInput {
    const busqueda = filtros.search?.trim();
    const numero =
      busqueda && /^\d{1,9}$/.test(busqueda) ? Number(busqueda) : null;

    return {
      ...(filtros.clienteId ? { clienteId: filtros.clienteId } : {}),
      ...(busqueda
        ? {
            OR: [
              ...(numero ? [{ id: numero }] : []),
              {
                cliente: {
                  OR: [
                    { nombre: { contains: busqueda, mode: 'insensitive' } },
                    { apellidos: { contains: busqueda, mode: 'insensitive' } },
                  ],
                },
              },
            ] as Prisma.CreditoWhereInput[],
          }
        : {}),
    };
  }
}
