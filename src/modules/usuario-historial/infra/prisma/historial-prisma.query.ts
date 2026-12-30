import { Injectable } from '@nestjs/common';
import { Paginacion, ResultadoPaginado } from 'src/common/hexagonal/paginacion';
import { rangoDiasNegocio } from 'src/common/reloj/fecha-negocio';
import { PrismaTransaccional } from 'src/common/transaccion/prisma-transaccional.service';
import {
  BandejaTicket,
  estadosDeBandeja,
} from '../../../ticket-soporte/public/ticket-soporte.types';
import { TipoHistorial } from '../../domain/enums/tipo-historial.enum';
import {
  HistorialQueryPort,
  PeriodoResumen,
} from '../../domain/ports/historial-query.port';
import {
  FiltrosHistorial,
  RegistroHistorial,
  ResumenHistorial,
} from '../../domain/read-models/historial.read-model';
import { HistorialCampoPrismaQuery } from './historial-campo-prisma.query';
import { HistorialCobrosPrismaQuery } from './historial-cobros-prisma.query';
import {
  comoTecnico,
  HistorialTicketsPrismaQuery,
} from './historial-tickets-prisma.query';

/** Solo lectura sobre las tablas de otros módulos (estándar §4.7). */
@Injectable()
export class HistorialPrismaQuery implements HistorialQueryPort {
  constructor(
    private readonly transaccional: PrismaTransaccional,
    private readonly tickets: HistorialTicketsPrismaQuery,
    private readonly cobros: HistorialCobrosPrismaQuery,
    private readonly campo: HistorialCampoPrismaQuery,
  ) {}

  private get db() {
    return this.transaccional.cliente;
  }

  async existeUsuario(usuarioId: number): Promise<boolean> {
    return (await this.db.usuario.count({ where: { id: usuarioId } })) > 0;
  }

  findMany(
    tipo: TipoHistorial,
    filtros: FiltrosHistorial,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<RegistroHistorial>> {
    switch (tipo) {
      case TipoHistorial.TICKETS:
        return this.tickets.findMany(filtros, paginacion);
      case TipoHistorial.PAGOS:
        return this.cobros.pagos(filtros, paginacion);
      case TipoHistorial.FACTURAS:
        return this.cobros.facturas(filtros, paginacion);
      case TipoHistorial.RUTAS:
        return this.cobros.rutas(filtros, paginacion);
      case TipoHistorial.INSTALACIONES:
        return this.campo.instalaciones(filtros, paginacion);
      case TipoHistorial.DESINSTALACIONES:
        return this.campo.desinstalaciones(filtros, paginacion);
    }
  }

  async resumen(periodo: PeriodoResumen): Promise<ResumenHistorial> {
    const { usuarioId } = periodo;
    const rango = rangoDiasNegocio(periodo.desde, periodo.hasta);
    const resueltos = estadosDeBandeja(BandejaTicket.RESUELTOS);
    const finalizadas = {
      estado: 'COMPLETADA' as const,
      fechaFinalizacion: rango,
      tecnicos: { some: { tecnicoId: usuarioId } },
    };

    const [
      ticketsResueltos,
      ticketsPendientes,
      ticketsCreados,
      pagos,
      facturasCreadas,
      instalaciones,
      desinstalaciones,
      rutas,
    ] = await Promise.all([
      this.db.ticketSoporte.count({
        where: {
          OR: comoTecnico(usuarioId),
          estado: { in: resueltos },
          fechaCierre: rango,
        },
      }),
      this.db.ticketSoporte.count({
        where: {
          OR: comoTecnico(usuarioId),
          estado: {
            notIn: [
              ...resueltos,
              ...estadosDeBandeja(BandejaTicket.CANCELADOS),
            ],
          },
        },
      }),
      this.db.ticketSoporte.count({
        where: { creadoPorId: usuarioId, fechaApertura: rango },
      }),
      this.db.pagoFacturaInternet.aggregate({
        where: { cobradorId: usuarioId, fechaPago: rango },
        _count: true,
        _sum: { montoPagado: true },
      }),
      this.db.facturaInternet.count({
        where: { creadorId: usuarioId, creadoEn: rango },
      }),
      this.db.clienteInstalacion.count({ where: finalizadas }),
      this.db.clienteDesinstalacion.count({ where: finalizadas }),
      this.db.ruta.count({
        where: { cobradorId: usuarioId, eliminadoEn: null },
      }),
    ]);

    return {
      ticketsResueltos,
      ticketsPendientes,
      ticketsCreados,
      pagos: { cantidad: pagos._count, monto: pagos._sum.montoPagado ?? 0 },
      facturasCreadas,
      instalaciones,
      desinstalaciones,
      rutas,
    };
  }
}
