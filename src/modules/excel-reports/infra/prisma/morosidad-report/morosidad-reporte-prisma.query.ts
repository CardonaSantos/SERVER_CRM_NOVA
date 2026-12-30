import { telefonoPrincipal } from 'src/common/hexagonal/telefonos-cliente';
import { CONTACTOS_TELEFONO } from 'src/prisma/contactos-telefono.select';
import { Injectable } from '@nestjs/common';

import { Prisma } from '@prisma/client';

import { inicioDiaNegocio } from 'src/common/reloj/fecha-negocio';

import { PrismaService } from 'src/prisma/prisma.service';

import type { MorosidadReporteFilters } from '../../../domain/filters/morosidad-reporte/morosidad-reporte-filters';

import type { MorosidadReporteQueryPort } from '../../../domain/ports/morosidad-reportes/morosidad-reporte-query.port';

import type {
  MorosidadCasoRow,
  MorosidadClienteInfo,
  MorosidadFacturaRow,
  MorosidadZonaInfo,
} from '../../../domain/read-models/morosidad-reporte/morosidad-reporte-data';

/** Mismas facturas que la cobranza automática considera vencidas. */
const ESTADOS_FACTURA_VENCIBLES = ['PENDIENTE', 'PARCIAL', 'VENCIDA'] as const;

const ESTADOS_CASO_ACTIVO = ['ABIERTO', 'EN_COLA', 'SUSPENDIDO'] as const;

const nombreCompleto = (nombre: string, apellidos: string | null): string =>
  [nombre, apellidos].filter(Boolean).join(' ').trim();

/** Solo lectura (estándar §4.7): no escribe ni cambia nada. */
@Injectable()
export class MorosidadReportePrismaQuery implements MorosidadReporteQueryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findFacturasVencidas(
    filters: MorosidadReporteFilters,
  ): Promise<MorosidadFacturaRow[]> {
    const cliente: Prisma.ClienteInternetWhereInput = {
      isEliminado: false,
    };

    if (filters.zonaIds.length > 0) {
      cliente.facturacionZonaId = { in: filters.zonaIds };
    }

    if (filters.sectorIds.length > 0) {
      cliente.sectorId = { in: filters.sectorIds };
    }

    if (filters.estadosCobranza.length > 0) {
      cliente.estadoCobranza = { in: filters.estadosCobranza };
    }

    const records = await this.prisma.facturaInternet.findMany({
      where: {
        estadoFacturaInternet: { in: [...ESTADOS_FACTURA_VENCIBLES] },
        fechaPagoEsperada: { lt: filters.fechaCorte },
        cliente,
      },

      select: {
        id: true,
        clienteId: true,
        periodo: true,
        fechaPagoEsperada: true,
        estadoFacturaInternet: true,
        montoPago: true,
        saldoPendiente: true,
      },

      orderBy: [{ clienteId: 'asc' }, { fechaPagoEsperada: 'asc' }],
    });

    return records.flatMap((record) =>
      record.fechaPagoEsperada
        ? [
            {
              facturaId: record.id,
              clienteId: record.clienteId,
              periodo: record.periodo,
              fechaPagoEsperada: record.fechaPagoEsperada,
              estadoFactura: record.estadoFacturaInternet,
              montoFactura: record.montoPago ?? 0,
              saldoPendiente: record.saldoPendiente ?? 0,
            },
          ]
        : [],
    );
  }

  async findClientes(clienteIds: number[]): Promise<MorosidadClienteInfo[]> {
    if (clienteIds.length === 0) {
      return [];
    }

    const [clientes, pagos] = await Promise.all([
      this.prisma.clienteInternet.findMany({
        where: { id: { in: clienteIds } },

        select: {
          id: true,
          nombre: true,
          apellidos: true,
          telefono: true,
          contactos: CONTACTOS_TELEFONO,
          direccion: true,
          estadoCliente: true,
          estadoCobranza: true,
          excluirCorteAutomatico: true,
          facturacionZona: { select: { id: true, nombre: true } },
          sector: { select: { nombre: true } },
          servicioInternet: { select: { nombre: true, precio: true } },
        },
      }),

      this.prisma.pagoFacturaInternet.groupBy({
        by: ['clienteId'],
        where: { clienteId: { in: clienteIds } },
        _max: { fechaPago: true },
      }),
    ]);

    const ultimoPago = new Map(
      pagos.map((pago) => [pago.clienteId, pago._max.fechaPago]),
    );

    return clientes.map((cliente) => ({
      clienteId: cliente.id,
      nombre: nombreCompleto(cliente.nombre, cliente.apellidos),
      telefono: telefonoPrincipal(cliente.telefono, cliente.contactos),
      direccion: cliente.direccion,
      zonaId: cliente.facturacionZona?.id ?? null,
      zona: cliente.facturacionZona?.nombre ?? null,
      sector: cliente.sector?.nombre ?? null,
      plan: cliente.servicioInternet?.nombre ?? null,
      precioPlan: cliente.servicioInternet?.precio ?? null,
      estadoCliente: cliente.estadoCliente,
      estadoCobranza: cliente.estadoCobranza,
      excluidoDelCorte: cliente.excluirCorteAutomatico,
      ultimoPago: ultimoPago.get(cliente.id) ?? null,
    }));
  }

  async findCasosActivos(zonaIds: number[]): Promise<MorosidadCasoRow[]> {
    const records = await this.prisma.casoMora.findMany({
      where: {
        estado: { in: [...ESTADOS_CASO_ACTIVO] },
        ...(zonaIds.length > 0 ? { facturacionZonaId: { in: zonaIds } } : {}),
      },

      select: {
        id: true,
        clienteId: true,
        estado: true,
        facturasVencidas: true,
        montoVencido: true,
        estadoAviso: true,
        avisoEnviadoEn: true,
        cortarDesde: true,
        suspendidoEn: true,
        creadoEn: true,
        cliente: { select: { nombre: true, apellidos: true } },
        facturacionZona: { select: { id: true, nombre: true } },
      },

      orderBy: { creadoEn: 'asc' },
    });

    return records.map((record) => ({
      casoId: record.id,
      clienteId: record.clienteId,
      clienteNombre: nombreCompleto(
        record.cliente.nombre,
        record.cliente.apellidos,
      ),
      zonaId: record.facturacionZona.id,
      zona: record.facturacionZona.nombre,
      estado: record.estado,
      facturasVencidasAlAbrir: record.facturasVencidas,
      montoVencidoAlAbrir: Number(record.montoVencido),
      estadoAviso: record.estadoAviso,
      avisoEnviadoEn: record.avisoEnviadoEn,
      // @db.Date llega a medianoche UTC; se lleva a medianoche de Guatemala
      // para que Excel y las comparaciones muestren el mismo día.
      cortarDesde: record.cortarDesde
        ? inicioDiaNegocio(record.cortarDesde.toISOString().slice(0, 10))
        : null,
      suspendidoEn: record.suspendidoEn,
      creadoEn: record.creadoEn,
    }));
  }

  async findZonas(zonaIds: number[]): Promise<MorosidadZonaInfo[]> {
    const zonas = await this.prisma.facturacionZona.findMany({
      where: {
        eliminadoEn: null,
        ...(zonaIds.length > 0 ? { id: { in: zonaIds } } : {}),
      },

      select: {
        id: true,
        nombre: true,
        modoCorte: true,
        diasGraciaCorte: true,
      },

      orderBy: { nombre: 'asc' },
    });

    return zonas.map((zona) => ({
      zonaId: zona.id,
      nombre: zona.nombre,
      modoCorte: zona.modoCorte,
      diasGraciaCorte: zona.diasGraciaCorte,
    }));
  }
}
