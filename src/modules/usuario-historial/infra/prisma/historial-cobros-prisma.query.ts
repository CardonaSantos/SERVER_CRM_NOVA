import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  aDesplazamiento,
  crearResultadoPaginado,
  Paginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { rangoDiasNegocio } from 'src/common/reloj/fecha-negocio';
import { PrismaTransaccional } from 'src/common/transaccion/prisma-transaccional.service';
import {
  FiltrosHistorial,
  RegistroHistorial,
} from '../../domain/read-models/historial.read-model';
import { clienteDe, SELECT_CLIENTE } from './registro-historial-prisma.mapper';

const periodoLegible = (periodo: string) =>
  `${periodo.slice(4, 6)}/${periodo.slice(0, 4)}`;

/**
 * Pagos que cobró, facturas que generó a mano y rutas a su cargo. Es un
 * historial: incluye a clientes eliminados después.
 */
@Injectable()
export class HistorialCobrosPrismaQuery {
  constructor(private readonly transaccional: PrismaTransaccional) {}

  private get db() {
    return this.transaccional.cliente;
  }

  async pagos(
    filtros: FiltrosHistorial,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<RegistroHistorial>> {
    const where: Prisma.PagoFacturaInternetWhereInput = {
      cobradorId: filtros.usuarioId,
      fechaPago: rangoDiasNegocio(filtros.desde, filtros.hasta),
    };

    const [registros, total] = await Promise.all([
      this.db.pagoFacturaInternet.findMany({
        where,
        select: {
          id: true,
          facturaInternetId: true,
          montoPagado: true,
          metodoPago: true,
          numeroBoleta: true,
          fechaPago: true,
          cliente: SELECT_CLIENTE,
          facturaInternet: { select: { periodo: true } },
        },
        orderBy: [{ fechaPago: filtros.sortDir }, { id: filtros.sortDir }],
        ...aDesplazamiento(paginacion),
      }),
      this.db.pagoFacturaInternet.count({ where }),
    ]);

    const items = registros.map(
      (p): RegistroHistorial => ({
        id: p.id,
        destinoId: p.facturaInternetId,
        fecha: p.fechaPago,
        fechaFin: null,
        referencia: `Factura #${p.facturaInternetId} · ${periodoLegible(p.facturaInternet.periodo)}`,
        detalle: p.numeroBoleta ? `Boleta ${p.numeroBoleta}` : null,
        cliente: clienteDe(p.cliente),
        estado: p.metodoPago,
        monto: p.montoPagado,
        participacion: [],
      }),
    );

    return crearResultadoPaginado(items, total, paginacion);
  }

  /** Solo las generadas por una persona: las del ciclo no tienen autor. */
  async facturas(
    filtros: FiltrosHistorial,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<RegistroHistorial>> {
    const where: Prisma.FacturaInternetWhereInput = {
      creadorId: filtros.usuarioId,
      creadoEn: rangoDiasNegocio(filtros.desde, filtros.hasta),
    };

    const [registros, total] = await Promise.all([
      this.db.facturaInternet.findMany({
        where,
        select: {
          id: true,
          periodo: true,
          detalleFactura: true,
          montoPago: true,
          estadoFacturaInternet: true,
          creadoEn: true,
          cliente: SELECT_CLIENTE,
        },
        orderBy: [{ creadoEn: filtros.sortDir }, { id: filtros.sortDir }],
        ...aDesplazamiento(paginacion),
      }),
      this.db.facturaInternet.count({ where }),
    ]);

    const items = registros.map(
      (f): RegistroHistorial => ({
        id: f.id,
        destinoId: f.id,
        fecha: f.creadoEn,
        fechaFin: null,
        referencia: `Factura #${f.id} · ${periodoLegible(f.periodo)}`,
        detalle: f.detalleFactura,
        cliente: clienteDe(f.cliente),
        estado: f.estadoFacturaInternet,
        monto: f.montoPago,
        participacion: [],
      }),
    );

    return crearResultadoPaginado(items, total, paginacion);
  }

  /** Las que tiene a su cargo hoy; el monto es lo que él cobró en cada una. */
  async rutas(
    filtros: FiltrosHistorial,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<RegistroHistorial>> {
    const where: Prisma.RutaWhereInput = {
      cobradorId: filtros.usuarioId,
      eliminadoEn: null,
      creadoEn: rangoDiasNegocio(filtros.desde, filtros.hasta),
    };

    const [registros, total] = await Promise.all([
      this.db.ruta.findMany({
        where,
        select: {
          id: true,
          nombreRuta: true,
          estadoRuta: true,
          creadoEn: true,
          _count: {
            select: { clientes: { where: { isEliminado: false } } },
          },
        },
        orderBy: [{ creadoEn: filtros.sortDir }, { id: filtros.sortDir }],
        ...aDesplazamiento(paginacion),
      }),
      this.db.ruta.count({ where }),
    ]);

    const cobrado = await this.db.pagoFacturaInternet.groupBy({
      by: ['rutaId'],
      where: {
        cobradorId: filtros.usuarioId,
        rutaId: { in: registros.map((r) => r.id) },
      },
      _sum: { montoPagado: true },
    });
    const porRuta = new Map(
      cobrado.map((c) => [c.rutaId, c._sum.montoPagado ?? 0]),
    );

    const items = registros.map(
      (r): RegistroHistorial => ({
        id: r.id,
        destinoId: r.id,
        fecha: r.creadoEn,
        fechaFin: null,
        referencia: r.nombreRuta,
        detalle: `${r._count.clientes} cliente(s)`,
        cliente: null,
        estado: r.estadoRuta,
        monto: porRuta.get(r.id) ?? 0,
        participacion: [],
      }),
    );

    return crearResultadoPaginado(items, total, paginacion);
  }
}
