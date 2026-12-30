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
  BandejaTicket,
  EstadoTicket,
  estadosDeBandeja,
  faseDe,
} from '../../../ticket-soporte/public/ticket-soporte.types';
import { Participacion } from '../../domain/enums/participacion.enum';
import {
  FiltrosHistorial,
  RegistroHistorial,
} from '../../domain/read-models/historial.read-model';
import {
  clienteDe,
  participaciones,
  SELECT_CLIENTE,
} from './registro-historial-prisma.mapper';

const SELECT = {
  id: true,
  titulo: true,
  estado: true,
  fechaApertura: true,
  fechaCierre: true,
  tecnicoId: true,
  creadoPorId: true,
  asignaciones: { select: { tecnicoId: true } },
  cliente: SELECT_CLIENTE,
} satisfies Prisma.TicketSoporteSelect;

/** Como técnico: principal o apoyo (la misma regla que las metas). */
export const comoTecnico = (
  usuarioId: number,
): Prisma.TicketSoporteWhereInput[] => [
  { tecnicoId: usuarioId },
  { asignaciones: { some: { tecnicoId: usuarioId } } },
];

@Injectable()
export class HistorialTicketsPrismaQuery {
  constructor(private readonly transaccional: PrismaTransaccional) {}

  private get db() {
    return this.transaccional.cliente;
  }

  async findMany(
    filtros: FiltrosHistorial,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<RegistroHistorial>> {
    const { usuarioId, resueltos, participacion, sortDir } = filtros;
    const rango = rangoDiasNegocio(filtros.desde, filtros.hasta);

    const participa: Prisma.TicketSoporteWhereInput[] = [];
    if (participacion !== Participacion.CREADOR) {
      participa.push(...comoTecnico(usuarioId));
    }
    if (participacion !== Participacion.TECNICO) {
      participa.push({ creadoPorId: usuarioId });
    }

    const where: Prisma.TicketSoporteWhereInput = {
      OR: participa,
      ...(resueltos
        ? {
            estado: { in: estadosDeBandeja(BandejaTicket.RESUELTOS) },
            fechaCierre: rango,
          }
        : { fechaApertura: rango }),
    };

    const [registros, total] = await Promise.all([
      this.db.ticketSoporte.findMany({
        where,
        select: SELECT,
        orderBy: [
          resueltos ? { fechaCierre: sortDir } : { fechaApertura: sortDir },
          { id: sortDir },
        ],
        ...aDesplazamiento(paginacion),
      }),
      this.db.ticketSoporte.count({ where }),
    ]);

    const items = registros.map((t): RegistroHistorial => {
      const principal = t.tecnicoId === usuarioId;

      return {
        id: t.id,
        destinoId: t.id,
        fecha: t.fechaApertura,
        fechaFin: t.fechaCierre,
        referencia: `#${t.id} · ${t.titulo ?? 'Sin título'}`,
        detalle: null,
        cliente: clienteDe(t.cliente),
        estado: faseDe(t.estado as EstadoTicket),
        monto: null,
        participacion: participaciones([
          [Participacion.TECNICO, principal],
          [
            Participacion.APOYO,
            !principal && t.asignaciones.some((a) => a.tecnicoId === usuarioId),
          ],
          [Participacion.CREADOR, t.creadoPorId === usuarioId],
        ]),
      };
    });

    return crearResultadoPaginado(items, total, paginacion);
  }
}
