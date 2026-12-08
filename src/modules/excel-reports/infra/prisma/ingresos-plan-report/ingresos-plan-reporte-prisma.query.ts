import { Injectable } from '@nestjs/common';

import { Prisma } from '@prisma/client';

import { PrismaService } from 'src/prisma/prisma.service';

import type { IngresosPlanReporteFilters } from '../../../domain/filters/ingresos-plan-reporte/ingresos-plan-reporte-filters';

import type { IngresosPlanReporteQueryPort } from '../../../domain/ports/ingresos-plan-reportes/ingresos-plan-reporte-query.port';

import type {
  IngresosPlanClienteRow,
  IngresosPlanFacturacionRow,
  IngresosPlanInfo,
} from '../../../domain/read-models/ingresos-plan-reporte/ingresos-plan-reporte-data';

/** Solo lectura (estándar §4.7): no escribe ni cambia nada. */
@Injectable()
export class IngresosPlanReportePrismaQuery
  implements IngresosPlanReporteQueryPort
{
  constructor(private readonly prisma: PrismaService) {}

  async findPlanes(planIds: number[]): Promise<IngresosPlanInfo[]> {
    const planes = await this.prisma.servicioInternet.findMany({
      where: {
        eliminadoEn: null,
        ...(planIds.length > 0 ? { id: { in: planIds } } : {}),
      },

      select: {
        id: true,
        nombre: true,
        velocidad: true,
        precio: true,
        estado: true,
      },

      orderBy: { nombre: 'asc' },
    });

    return planes.map((plan) => ({
      planId: plan.id,
      nombre: plan.nombre,
      velocidad: plan.velocidad,
      precio: plan.precio,
      estado: plan.estado,
    }));
  }

  async findClientes(
    filters: IngresosPlanReporteFilters,
  ): Promise<IngresosPlanClienteRow[]> {
    const clientes = await this.prisma.clienteInternet.findMany({
      where: {
        isEliminado: false,

        estadoCliente: { in: ['ACTIVO', 'SUSPENDIDO'] },

        ...(filters.planIds.length > 0
          ? { servicioInternetId: { in: filters.planIds } }
          : {}),

        ...(filters.zonaIds.length > 0
          ? { facturacionZonaId: { in: filters.zonaIds } }
          : {}),
      },

      select: {
        id: true,
        nombre: true,
        apellidos: true,
        estadoCliente: true,
        servicioInternetId: true,
        desinstaladoEn: true,
        facturacionZona: { select: { id: true, nombre: true } },
      },
    });

    return clientes.map((cliente) => ({
      clienteId: cliente.id,
      nombre: [cliente.nombre, cliente.apellidos].filter(Boolean).join(' ').trim(),
      activo: cliente.estadoCliente === 'ACTIVO',
      planId: cliente.servicioInternetId,
      zonaId: cliente.facturacionZona?.id ?? null,
      zona: cliente.facturacionZona?.nombre ?? null,
      tieneFechaDesinstalacion: cliente.desinstaladoEn !== null,
    }));
  }

  async findFacturacionPorPlan(
    filters: IngresosPlanReporteFilters,
  ): Promise<IngresosPlanFacturacionRow[]> {
    if (filters.periodos.length === 0) {
      return [];
    }

    const planes =
      filters.planIds.length > 0
        ? Prisma.sql`AND c."servicioInternetId" = ANY(${filters.planIds}::int[])`
        : Prisma.empty;

    const zonas =
      filters.zonaIds.length > 0
        ? Prisma.sql`AND f."facturacionZonaId" = ANY(${filters.zonaIds}::int[])`
        : Prisma.empty;

    // El plan es el que el cliente tiene hoy: la factura no guarda el plan con el que se generó.
    const filas = await this.prisma.$queryRaw<
      {
        planId: number | null;
        periodo: string;
        facturas: number;
        facturado: number;
        cobrado: number;
        pendiente: number;
      }[]
    >(Prisma.sql`
      SELECT c."servicioInternetId" AS "planId",
             f."periodo",
             COUNT(*)::int AS "facturas",
             COALESCE(SUM(f."montoPago"), 0)::float8 AS "facturado",
             COALESCE(SUM(p."cobrado"), 0)::float8 AS "cobrado",
             COALESCE(SUM(f."saldoPendiente"), 0)::float8 AS "pendiente"
      FROM "FacturaInternet" f
      JOIN "ClienteInternet" c ON c."id" = f."clienteId"
      LEFT JOIN (
        SELECT "facturaInternetId", SUM("montoPagado") AS "cobrado"
        FROM "PagoFacturaInternet"
        GROUP BY "facturaInternetId"
      ) p ON p."facturaInternetId" = f."id"
      WHERE f."periodo" = ANY(${filters.periodos}::text[])
        AND f."estadoFacturaInternet" <> 'ANULADA'
        AND c."isEliminado" = false
        ${planes}
        ${zonas}
      GROUP BY c."servicioInternetId", f."periodo"
    `);

    return filas.map((fila) => ({
      planId: fila.planId,
      periodo: fila.periodo,
      facturas: fila.facturas,
      facturado: fila.facturado,
      cobrado: fila.cobrado,
      pendiente: fila.pendiente,
    }));
  }
}
