import { telefonoPrincipal } from 'src/common/hexagonal/telefonos-cliente';
import { CONTACTOS_TELEFONO } from 'src/prisma/contactos-telefono.select';
import { Injectable } from '@nestjs/common';

import { Prisma } from '@prisma/client';

import { PrismaService } from 'src/prisma/prisma.service';

import {
  ESTADOS_CLIENTE_PPPOE,
  type PppoeReporteFilters,
} from '../../../domain/filters/pppoe-reporte/pppoe-reporte-filters';

import type { PppoeReporteQueryPort } from '../../../domain/ports/pppoe-reportes/pppoe-reporte-query.port';

import type { PppoeClienteRow } from '../../../domain/read-models/pppoe-reporte/pppoe-reporte-data';

const CUENTAS_TERMINADAS = ['ELIMINADA', 'CANCELADA'];

const SELECT = {
  id: true,
  nombre: true,
  apellidos: true,
  telefono: true,
  contactos: CONTACTOS_TELEFONO,
  estadoCliente: true,
  estadoCobranza: true,
  isEliminado: true,
  desinstaladoEn: true,
  fechaInstalacion: true,
  facturacionZona: { select: { nombre: true } },
  sector: { select: { nombre: true } },
  servicioInternet: { select: { nombre: true } },
  MikrotikRouter: { select: { nombre: true } },
  accesosInternet: {
    where: { estado: { not: 'BAJA' } },
    select: {
      metodoAutenticacion: true,
      tecnologia: true,
      estado: true,
      cuentaPppoe: {
        select: {
          usuario: true,
          estado: true,
          ultimaSincronizacionEn: true,
          ultimoError: true,
          actualizadoEn: true,
        },
      },
    },
  },
} satisfies Prisma.ClienteInternetSelect;

type ClienteRecord = Prisma.ClienteInternetGetPayload<{
  select: typeof SELECT;
}>;

/** Solo lectura (estándar §4.7): no escribe ni cambia nada. */
@Injectable()
export class PppoeReportePrismaQuery implements PppoeReporteQueryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findClientesParaRevision(
    filters: PppoeReporteFilters,
  ): Promise<PppoeClienteRow[]> {
    const estados =
      filters.estadosCliente.length > 0
        ? filters.estadosCliente
        : [...ESTADOS_CLIENTE_PPPOE];

    const records = await this.prisma.clienteInternet.findMany({
      where: {
        isEliminado: false,
        desinstaladoEn: null,
        estadoCliente: { in: estados },
        ...this.ubicacion(filters),
      },

      select: SELECT,
    });

    return records.map((record) => this.toRow(record));
  }

  async findClientesConCuentaActivaIndebida(
    filters: PppoeReporteFilters,
  ): Promise<PppoeClienteRow[]> {
    const records = await this.prisma.clienteInternet.findMany({
      where: {
        AND: [
          {
            accesosInternet: {
              some: {
                estado: { not: 'BAJA' },
                cuentaPppoe: {
                  is: { estado: { in: ['ACTIVA', 'EN_ACTIVACION'] } },
                },
              },
            },
          },
          {
            OR: [
              { isEliminado: true },
              { desinstaladoEn: { not: null } },
              { estadoCliente: { in: ['SUSPENDIDO', 'DESINSTALADO'] } },
            ],
          },
        ],
        ...this.ubicacion(filters),
      },

      select: SELECT,
    });

    return records.map((record) => this.toRow(record));
  }

  private ubicacion(
    filters: PppoeReporteFilters,
  ): Prisma.ClienteInternetWhereInput {
    return {
      ...(filters.zonaIds.length > 0
        ? { facturacionZonaId: { in: filters.zonaIds } }
        : {}),

      ...(filters.sectorIds.length > 0
        ? { sectorId: { in: filters.sectorIds } }
        : {}),
    };
  }

  private toRow(record: ClienteRecord): PppoeClienteRow {
    return {
      clienteId: record.id,
      nombre: [record.nombre, record.apellidos]
        .filter(Boolean)
        .join(' ')
        .trim(),
      telefono: telefonoPrincipal(record.telefono, record.contactos),
      zona: record.facturacionZona?.nombre ?? null,
      sector: record.sector?.nombre ?? null,
      plan: record.servicioInternet?.nombre ?? null,
      estadoCliente: record.estadoCliente,
      estadoCobranza: record.estadoCobranza,
      eliminado: record.isEliminado,
      desinstalado: record.desinstaladoEn !== null,
      fechaInstalacion: record.fechaInstalacion,
      routerLegado: record.MikrotikRouter?.nombre ?? null,

      accesos: record.accesosInternet.map((acceso) => ({
        metodoAutenticacion: acceso.metodoAutenticacion,
        tecnologia: acceso.tecnologia,
        estado: acceso.estado,
      })),

      cuentas: record.accesosInternet.flatMap((acceso) =>
        acceso.cuentaPppoe &&
        !CUENTAS_TERMINADAS.includes(acceso.cuentaPppoe.estado)
          ? [
              {
                usuario: acceso.cuentaPppoe.usuario,
                estado: acceso.cuentaPppoe.estado,
                ultimaSincronizacionEn:
                  acceso.cuentaPppoe.ultimaSincronizacionEn,
                ultimoError: acceso.cuentaPppoe.ultimoError,
                actualizadoEn: acceso.cuentaPppoe.actualizadoEn,
              },
            ]
          : [],
      ),
    };
  }
}
