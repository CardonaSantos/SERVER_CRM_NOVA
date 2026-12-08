import { Injectable } from '@nestjs/common';

import { PrismaService } from 'src/prisma/prisma.service';

import type { ProductividadReporteFilters } from '../../../domain/filters/productividad-reporte/productividad-reporte-filters';

import type { ProductividadReporteQueryPort } from '../../../domain/ports/productividad-reportes/productividad-reporte-query.port';

import type {
  ProductividadCargaRow,
  ProductividadRol,
  ProductividadTecnicoInfo,
  ProductividadTrabajoRow,
} from '../../../domain/read-models/productividad-reporte/productividad-reporte-data';

const ESTADOS_TICKET_CERRADOS = ['RESUELTA', 'CANCELADA', 'ARCHIVADA'] as const;

const nombreCompleto = (
  nombre: string,
  apellidos: string | null | undefined,
): string => [nombre, apellidos].filter(Boolean).join(' ').trim();

const minutosEntre = (desde: Date | null, hasta: Date | null): number | null =>
  desde && hasta && hasta >= desde
    ? Math.round((hasta.getTime() - desde.getTime()) / 60000)
    : null;

/** Solo lectura (estándar §4.7): no escribe ni cambia nada. */
@Injectable()
export class ProductividadReportePrismaQuery
  implements ProductividadReporteQueryPort
{
  constructor(private readonly prisma: PrismaService) {}

  async findTecnicos(tecnicoIds: number[]): Promise<ProductividadTecnicoInfo[]> {
    const usuarios = await this.prisma.usuario.findMany({
      where:
        tecnicoIds.length > 0
          ? { id: { in: tecnicoIds } }
          : { rol: 'TECNICO', activo: true, eliminadoEn: null },

      select: { id: true, nombre: true },

      orderBy: { nombre: 'asc' },
    });

    return usuarios.map((usuario) => ({
      tecnicoId: usuario.id,
      nombre: usuario.nombre,
    }));
  }

  async findTrabajosTickets(
    filters: ProductividadReporteFilters,
  ): Promise<ProductividadTrabajoRow[]> {
    const rango = { gte: filters.desdeInclusivo, lt: filters.hastaExclusivo };

    const tickets = await this.prisma.ticketSoporte.findMany({
      where: {
        estado: 'RESUELTA',

        OR: [
          { fechaCierre: rango },
          { fechaCierre: null, fechaResolucionTecnico: rango },
        ],
      },

      select: {
        id: true,
        titulo: true,
        tecnicoId: true,
        fechaApertura: true,
        fechaCierre: true,
        fechaResolucionTecnico: true,
        tecnico: { select: { id: true, nombre: true } },
        cliente: { select: { nombre: true, apellidos: true } },
        asignaciones: {
          select: {
            tecnicoId: true,
            esResponsable: true,
            tiempoTecnicoMinutos: true,
            tecnico: { select: { nombre: true } },
          },
        },
      },
    });

    const filas: ProductividadTrabajoRow[] = [];

    for (const ticket of tickets) {
      const finalizadoEn = ticket.fechaCierre ?? ticket.fechaResolucionTecnico;

      if (!finalizadoEn) continue;

      const base = {
        tipo: 'TICKET' as const,
        trabajoId: ticket.id,
        cliente: ticket.cliente
          ? nombreCompleto(ticket.cliente.nombre, ticket.cliente.apellidos)
          : null,
        detalle: ticket.titulo,
        finalizadoEn,
        tiempoTotalMinutos: minutosEntre(ticket.fechaApertura, finalizadoEn),
        equipoRecuperado: null,
      };

      // Un técnico cuenta una sola vez por ticket; el principal es el responsable.
      const participantes = new Map<
        number,
        { nombre: string; rol: ProductividadRol; tiempo: number | null }
      >();

      for (const asignacion of ticket.asignaciones) {
        participantes.set(asignacion.tecnicoId, {
          nombre: asignacion.tecnico.nombre,
          rol: asignacion.esResponsable ? 'RESPONSABLE' : 'APOYO',
          tiempo: asignacion.tiempoTecnicoMinutos,
        });
      }

      if (ticket.tecnico) {
        participantes.set(ticket.tecnico.id, {
          nombre: ticket.tecnico.nombre,
          rol: 'RESPONSABLE',
          tiempo: participantes.get(ticket.tecnico.id)?.tiempo ?? null,
        });
      }

      for (const [tecnicoId, datos] of participantes) {
        filas.push({
          ...base,
          tecnicoId,
          tecnicoNombre: datos.nombre,
          rol: datos.rol,
          tiempoMinutos: datos.tiempo,
        });
      }
    }

    return filas;
  }

  async findTrabajosInstalaciones(
    filters: ProductividadReporteFilters,
  ): Promise<ProductividadTrabajoRow[]> {
    const registros = await this.prisma.clienteInstalacionTecnico.findMany({
      where: {
        tecnicoId: { not: null },

        instalacion: {
          estado: 'COMPLETADA',
          fechaFinalizacion: {
            gte: filters.desdeInclusivo,
            lt: filters.hastaExclusivo,
          },
        },
      },

      select: {
        tecnicoId: true,
        rol: true,
        esResponsable: true,
        tiempoMinutos: true,
        tecnicoNombreSnapshot: true,
        tecnico: { select: { nombre: true } },
        instalacion: {
          select: {
            id: true,
            tipo: true,
            fechaInicio: true,
            fechaFinalizacion: true,
            cliente: { select: { nombre: true, apellidos: true } },
          },
        },
      },
    });

    return registros.flatMap((registro) => {
      const { instalacion } = registro;

      if (registro.tecnicoId === null || !instalacion.fechaFinalizacion) {
        return [];
      }

      return [
        {
          tipo: 'INSTALACION' as const,
          trabajoId: instalacion.id,
          tecnicoId: registro.tecnicoId,
          tecnicoNombre:
            registro.tecnico?.nombre ?? registro.tecnicoNombreSnapshot ?? '—',
          rol:
            registro.esResponsable || registro.rol === 'RESPONSABLE'
              ? ('RESPONSABLE' as const)
              : ('APOYO' as const),
          cliente: nombreCompleto(
            instalacion.cliente.nombre,
            instalacion.cliente.apellidos,
          ),
          detalle: instalacion.tipo,
          finalizadoEn: instalacion.fechaFinalizacion,
          tiempoMinutos:
            registro.tiempoMinutos ??
            minutosEntre(instalacion.fechaInicio, instalacion.fechaFinalizacion),
          tiempoTotalMinutos: null,
          equipoRecuperado: null,
        },
      ];
    });
  }

  async findTrabajosDesinstalaciones(
    filters: ProductividadReporteFilters,
  ): Promise<ProductividadTrabajoRow[]> {
    const registros = await this.prisma.clienteDesinstalacionTecnico.findMany({
      where: {
        tecnicoId: { not: null },

        desinstalacion: {
          estado: 'COMPLETADA',
          fechaFinalizacion: {
            gte: filters.desdeInclusivo,
            lt: filters.hastaExclusivo,
          },
        },
      },

      select: {
        tecnicoId: true,
        rol: true,
        esResponsable: true,
        tiempoMinutos: true,
        tecnicoNombreSnapshot: true,
        tecnico: { select: { nombre: true } },
        desinstalacion: {
          select: {
            id: true,
            tipo: true,
            fechaInicio: true,
            fechaFinalizacion: true,
            requiereRetiroEquipo: true,
            equipoRecuperado: true,
            cliente: { select: { nombre: true, apellidos: true } },
          },
        },
      },
    });

    return registros.flatMap((registro) => {
      const { desinstalacion } = registro;

      if (registro.tecnicoId === null || !desinstalacion.fechaFinalizacion) {
        return [];
      }

      return [
        {
          tipo: 'DESINSTALACION' as const,
          trabajoId: desinstalacion.id,
          tecnicoId: registro.tecnicoId,
          tecnicoNombre:
            registro.tecnico?.nombre ?? registro.tecnicoNombreSnapshot ?? '—',
          rol:
            registro.esResponsable || registro.rol === 'RESPONSABLE'
              ? ('RESPONSABLE' as const)
              : ('APOYO' as const),
          cliente: nombreCompleto(
            desinstalacion.cliente.nombre,
            desinstalacion.cliente.apellidos,
          ),
          detalle: desinstalacion.tipo,
          finalizadoEn: desinstalacion.fechaFinalizacion,
          tiempoMinutos:
            registro.tiempoMinutos ??
            minutosEntre(
              desinstalacion.fechaInicio,
              desinstalacion.fechaFinalizacion,
            ),
          tiempoTotalMinutos: null,
          // Solo tiene sentido si había equipo por retirar.
          equipoRecuperado: desinstalacion.requiereRetiroEquipo
            ? desinstalacion.equipoRecuperado
            : null,
        },
      ];
    });
  }

  async findCargaActual(tecnicoIds: number[]): Promise<ProductividadCargaRow[]> {
    const grupos = await this.prisma.ticketSoporte.groupBy({
      by: ['tecnicoId'],

      where: {
        estado: { notIn: [...ESTADOS_TICKET_CERRADOS] },

        tecnicoId: tecnicoIds.length > 0 ? { in: tecnicoIds } : { not: null },
      },

      _count: { _all: true },
    });

    return grupos.flatMap((grupo) =>
      grupo.tecnicoId === null
        ? []
        : [{ tecnicoId: grupo.tecnicoId, ticketsAbiertos: grupo._count._all }],
    );
  }
}
