import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  aDesplazamiento,
  crearResultadoPaginado,
  DireccionOrden,
  Paginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { PrismaService } from 'src/prisma/prisma.service';
import { ModoCorteZona } from '../../domain/enums/modo-corte-zona.enum';
import { OrdenZonaFacturacion } from '../../domain/enums/orden-zona-facturacion.enum';
import { ZonaFacturacionQueryPort } from '../../domain/ports/zona-facturacion-query.port';
import {
  CicloFacturacionZonaReadModel,
  ConfiguracionCorteZonaReadModel,
  ZonaFacturacionFiltros,
  ZonaFacturacionListItem,
  ZonaFacturacionOpcion,
} from '../../domain/read-models/zona-facturacion-listado.read-model';
import { ZonaFacturacionPrismaMapper } from './zona-facturacion-prisma.mapper';

const CONTEOS = {
  select: {
    clientes: { where: { isEliminado: false } },
    facturas: true,
  },
} satisfies Prisma.FacturacionZonaCountOutputTypeDefaultArgs;

const ORDEN: Record<
  OrdenZonaFacturacion,
  (dir: DireccionOrden) => Prisma.FacturacionZonaOrderByWithRelationInput
> = {
  [OrdenZonaFacturacion.NOMBRE]: (dir) => ({ nombre: dir }),
  [OrdenZonaFacturacion.DIA_GENERACION_FACTURA]: (dir) => ({
    diaGeneracionFactura: dir,
  }),
  [OrdenZonaFacturacion.DIA_PAGO]: (dir) => ({ diaPago: dir }),
  [OrdenZonaFacturacion.CREADO_EN]: (dir) => ({ creadoEn: dir }),
};

type ZonaConContadores = Prisma.FacturacionZonaGetPayload<{
  include: { _count: typeof CONTEOS };
}>;

/** La misma forma en el listado y en el detalle. */
function aItem(record: ZonaConContadores): ZonaFacturacionListItem {
  return {
    ...ZonaFacturacionPrismaMapper.configuracion(record),
    ...ZonaFacturacionPrismaMapper.corte(record),
    id: record.id,
    creadoEn: record.creadoEn,
    actualizadoEn: record.actualizadoEn,
    clientes: record._count.clientes,
    facturas: record._count.facturas,
  };
}

@Injectable()
export class ZonaFacturacionPrismaQuery implements ZonaFacturacionQueryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(
    filtros: ZonaFacturacionFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<ZonaFacturacionListItem>> {
    const where = this.construirWhere(filtros);
    const dir = filtros.sortDir ?? 'asc';

    const [records, total] = await this.prisma.$transaction([
      this.prisma.facturacionZona.findMany({
        where,
        include: { _count: CONTEOS },
        orderBy: [
          ...(filtros.sortBy ? [ORDEN[filtros.sortBy](dir)] : []),
          { id: filtros.sortBy ? 'asc' : dir },
        ],
        ...aDesplazamiento(paginacion),
      }),
      this.prisma.facturacionZona.count({ where }),
    ]);

    return crearResultadoPaginado(records.map(aItem), total, paginacion);
  }

  async findById(id: number): Promise<ZonaFacturacionListItem | null> {
    const record = await this.prisma.facturacionZona.findFirst({
      where: { ...this.construirWhere({}), id },
      include: { _count: CONTEOS },
    });

    return record ? aItem(record) : null;
  }

  async findOpciones(): Promise<ZonaFacturacionOpcion[]> {
    const records = await this.prisma.facturacionZona.findMany({
      where: this.construirWhere({}),
      select: { id: true, nombre: true, _count: CONTEOS },
      orderBy: { id: 'asc' },
    });

    return records.map((record) => ({
      id: record.id,
      nombre: record.nombre,
      clientes: record._count.clientes,
      facturas: record._count.facturas,
    }));
  }

  async findConfiguracionesCorte(): Promise<ConfiguracionCorteZonaReadModel[]> {
    const records = await this.prisma.facturacionZona.findMany({
      where: {
        eliminadoEn: null,
        modoCorte: { not: 'DESACTIVADO' },
        suspenderTrasFacturas: { not: null },
        diasGraciaCorte: { not: null },
      },
      select: {
        id: true,
        modoCorte: true,
        suspenderTrasFacturas: true,
        diasGraciaCorte: true,
        maxReintentosCorte: true,
      },
      orderBy: { id: 'asc' },
    });

    return records.map((r) => ({
      zonaId: r.id,
      modoCorte: r.modoCorte as ModoCorteZona,
      facturasVencidasCorte: r.suspenderTrasFacturas!,
      diasGraciaCorte: r.diasGraciaCorte!,
      maxReintentosCorte: r.maxReintentosCorte,
    }));
  }

  async findCiclosFacturacion(): Promise<CicloFacturacionZonaReadModel[]> {
    const records = await this.prisma.facturacionZona.findMany({
      where: { eliminadoEn: null },
      select: {
        id: true,
        nombre: true,
        diaGeneracionFactura: true,
        diaPago: true,
        diaRecordatorio: true,
        diaSegundoRecordatorio: true,
        enviarRecordatorio: true,
        enviarRecordatorioGeneracion: true,
        enviarRecordatorio1: true,
        enviarRecordatorio2: true,
        enviarAvisoPago: true,
      },
      orderBy: { id: 'asc' },
    });

    return records.map((r) => ({
      zonaId: r.id,
      nombre: r.nombre,
      diaGeneracion: r.diaGeneracionFactura,
      diaPago: r.diaPago,
      diaRecordatorio1: r.diaRecordatorio,
      diaRecordatorio2: r.diaSegundoRecordatorio,
      enviarRecordatorio: r.enviarRecordatorio,
      enviarAvisoGeneracion: r.enviarRecordatorioGeneracion,
      enviarRecordatorio1: r.enviarRecordatorio1,
      enviarRecordatorio2: r.enviarRecordatorio2,
      enviarAvisoPago: r.enviarAvisoPago,
    }));
  }

  private construirWhere(
    filtros: ZonaFacturacionFiltros,
  ): Prisma.FacturacionZonaWhereInput {
    return {
      eliminadoEn: null,
      ...(filtros.search && {
        nombre: { contains: filtros.search, mode: 'insensitive' },
      }),
    };
  }
}
