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
import { Participacion } from '../../domain/enums/participacion.enum';
import {
  FiltrosHistorial,
  RegistroHistorial,
} from '../../domain/read-models/historial.read-model';
import {
  clienteDe,
  enPeriodoDeCampo,
  participaciones,
  SELECT_CLIENTE,
} from './registro-historial-prisma.mapper';

/** Instalaciones y desinstalaciones en las que tuvo que ver. */
@Injectable()
export class HistorialCampoPrismaQuery {
  constructor(private readonly transaccional: PrismaTransaccional) {}

  private get db() {
    return this.transaccional.cliente;
  }

  async instalaciones(
    filtros: FiltrosHistorial,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<RegistroHistorial>> {
    const { usuarioId, participacion, sortDir } = filtros;
    const casos: [Participacion, Prisma.ClienteInstalacionWhereInput][] = [
      [Participacion.TECNICO, { tecnicos: { some: { tecnicoId: usuarioId } } }],
      [Participacion.ASESOR, { asesorId: usuarioId }],
      [Participacion.CREADOR, { creadoPorId: usuarioId }],
      [Participacion.COMPLETADOR, { completadoPorId: usuarioId }],
    ];
    const where: Prisma.ClienteInstalacionWhereInput = {
      AND: [
        {
          OR: casos
            .filter(([p]) => !participacion || p === participacion)
            .map(([, condicion]) => condicion),
        },
        enPeriodoDeCampo(rangoDiasNegocio(filtros.desde, filtros.hasta)),
      ],
    };

    const [registros, total] = await Promise.all([
      this.db.clienteInstalacion.findMany({
        where,
        select: {
          id: true,
          estado: true,
          observaciones: true,
          creadoEn: true,
          fechaProgramada: true,
          fechaFinalizacion: true,
          asesorId: true,
          creadoPorId: true,
          completadoPorId: true,
          tecnicos: {
            where: { tecnicoId: usuarioId },
            select: { id: true },
          },
          cliente: SELECT_CLIENTE,
        },
        orderBy: [{ creadoEn: sortDir }, { id: sortDir }],
        ...aDesplazamiento(paginacion),
      }),
      this.db.clienteInstalacion.count({ where }),
    ]);

    const items = registros.map(
      (i): RegistroHistorial => ({
        id: i.id,
        destinoId: i.id,
        fecha: i.fechaProgramada ?? i.creadoEn,
        fechaFin: i.fechaFinalizacion,
        referencia: `Instalación #${i.id}`,
        detalle: i.observaciones,
        cliente: clienteDe(i.cliente),
        estado: i.estado,
        monto: null,
        participacion: participaciones([
          [Participacion.TECNICO, i.tecnicos.length > 0],
          [Participacion.ASESOR, i.asesorId === usuarioId],
          [Participacion.CREADOR, i.creadoPorId === usuarioId],
          [Participacion.COMPLETADOR, i.completadoPorId === usuarioId],
        ]),
      }),
    );

    return crearResultadoPaginado(items, total, paginacion);
  }

  async desinstalaciones(
    filtros: FiltrosHistorial,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<RegistroHistorial>> {
    const { usuarioId, participacion, sortDir } = filtros;
    const casos: [Participacion, Prisma.ClienteDesinstalacionWhereInput][] = [
      [Participacion.TECNICO, { tecnicos: { some: { tecnicoId: usuarioId } } }],
      [Participacion.SOLICITANTE, { solicitadoPorId: usuarioId }],
      [Participacion.EJECUTOR, { ejecutadoPorId: usuarioId }],
      [Participacion.CREADOR, { creadoPorId: usuarioId }],
    ];
    const where: Prisma.ClienteDesinstalacionWhereInput = {
      AND: [
        {
          OR: casos
            .filter(([p]) => !participacion || p === participacion)
            .map(([, condicion]) => condicion),
        },
        enPeriodoDeCampo(rangoDiasNegocio(filtros.desde, filtros.hasta)),
      ],
    };

    const [registros, total] = await Promise.all([
      this.db.clienteDesinstalacion.findMany({
        where,
        select: {
          id: true,
          estado: true,
          observaciones: true,
          creadoEn: true,
          fechaProgramada: true,
          fechaFinalizacion: true,
          solicitadoPorId: true,
          ejecutadoPorId: true,
          creadoPorId: true,
          tecnicos: {
            where: { tecnicoId: usuarioId },
            select: { id: true },
          },
          cliente: SELECT_CLIENTE,
        },
        orderBy: [{ creadoEn: sortDir }, { id: sortDir }],
        ...aDesplazamiento(paginacion),
      }),
      this.db.clienteDesinstalacion.count({ where }),
    ]);

    const items = registros.map(
      (d): RegistroHistorial => ({
        id: d.id,
        destinoId: d.id,
        fecha: d.fechaProgramada ?? d.creadoEn,
        fechaFin: d.fechaFinalizacion,
        referencia: `Desinstalación #${d.id}`,
        detalle: d.observaciones,
        cliente: clienteDe(d.cliente),
        estado: d.estado,
        monto: null,
        participacion: participaciones([
          [Participacion.TECNICO, d.tecnicos.length > 0],
          [Participacion.SOLICITANTE, d.solicitadoPorId === usuarioId],
          [Participacion.EJECUTOR, d.ejecutadoPorId === usuarioId],
          [Participacion.CREADOR, d.creadoPorId === usuarioId],
        ]),
      }),
    );

    return crearResultadoPaginado(items, total, paginacion);
  }
}
