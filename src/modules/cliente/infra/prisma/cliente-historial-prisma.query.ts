import { Injectable } from '@nestjs/common';
import { Prisma, TipoCambioEstadoCliente } from '@prisma/client';
import {
  aDesplazamiento,
  crearResultadoPaginado,
  Paginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { PrismaService } from 'src/prisma/prisma.service';
import { EstadoClientePersistido } from '../../domain/enums/estado-operativo-cliente.enum';
import { TipoCambioCliente } from '../../domain/enums/tipo-cambio-cliente.enum';
import { ClienteHistorialQueryPort } from '../../domain/ports/cliente-historial-query.port';
import {
  HistorialEstadoClienteFiltros,
  HistorialEstadoClienteItem,
} from '../../domain/read-models/cliente-historial.read-model';

@Injectable()
export class ClienteHistorialPrismaQuery implements ClienteHistorialQueryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(
    clienteId: number,
    filtros: HistorialEstadoClienteFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<HistorialEstadoClienteItem>> {
    const where = this.construirWhere(clienteId, filtros);
    const dir = filtros.sortDir ?? 'desc';

    const [records, total] = await this.prisma.$transaction([
      this.prisma.clienteEstadoHistorial.findMany({
        where,
        select: {
          id: true,
          tipoCambio: true,
          estadoAnterior: true,
          estadoNuevo: true,
          isEliminadoAnterior: true,
          isEliminadoNuevo: true,
          whatsappActivoAnterior: true,
          whatsappActivoNuevo: true,
          motivo: true,
          descripcion: true,
          creadoEn: true,
          cambiadoPor: { select: { id: true, nombre: true } },
        },
        orderBy: [{ creadoEn: dir }, { id: dir }],
        ...aDesplazamiento(paginacion),
      }),
      this.prisma.clienteEstadoHistorial.count({ where }),
    ]);

    const items = records.map((r) => ({
      id: r.id,
      tipoCambio: r.tipoCambio as string as TipoCambioCliente,
      estadoAnterior:
        r.estadoAnterior as string as EstadoClientePersistido | null,
      estadoNuevo: r.estadoNuevo as string as EstadoClientePersistido | null,
      eliminadoAnterior: r.isEliminadoAnterior,
      eliminadoNuevo: r.isEliminadoNuevo,
      whatsappActivoAnterior: r.whatsappActivoAnterior,
      whatsappActivoNuevo: r.whatsappActivoNuevo,
      motivo: r.motivo,
      descripcion: r.descripcion,
      cambiadoPor: r.cambiadoPor,
      creadoEn: r.creadoEn,
    }));

    return crearResultadoPaginado(items, total, paginacion);
  }

  private construirWhere(
    clienteId: number,
    filtros: HistorialEstadoClienteFiltros,
  ): Prisma.ClienteEstadoHistorialWhereInput {
    return {
      clienteId,
      ...(filtros.tipos?.length && {
        tipoCambio: {
          in: filtros.tipos.map((t) => t as string as TipoCambioEstadoCliente),
        },
      }),
      ...(filtros.search && {
        OR: [
          { motivo: { contains: filtros.search, mode: 'insensitive' } },
          { descripcion: { contains: filtros.search, mode: 'insensitive' } },
        ],
      }),
    };
  }
}
