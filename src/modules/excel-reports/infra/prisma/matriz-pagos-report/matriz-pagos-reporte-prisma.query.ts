import { telefonoPrincipal } from 'src/common/hexagonal/telefonos-cliente';
import { CONTACTOS_TELEFONO } from 'src/prisma/contactos-telefono.select';
import { Injectable } from '@nestjs/common';

import { Prisma } from '@prisma/client';

import { PrismaService } from 'src/prisma/prisma.service';

import type { MatrizPagosReporteFilters } from '../../../domain/filters/matriz-pagos-reporte/matriz-pagos-reporte-filters';

import type { MatrizPagosReporteQueryPort } from '../../../domain/ports/matriz-pagos-reportes/matriz-pagos-reporte-query.port';

import type {
  MatrizPagosClienteInfo,
  MatrizPagosFacturaRow,
} from '../../../domain/read-models/matriz-pagos-reporte/matriz-pagos-reporte-data';

/** Solo lectura (estándar §4.7): no escribe ni cambia nada. */
@Injectable()
export class MatrizPagosReportePrismaQuery
  implements MatrizPagosReporteQueryPort
{
  constructor(private readonly prisma: PrismaService) {}

  async findFacturas(
    filters: MatrizPagosReporteFilters,
  ): Promise<MatrizPagosFacturaRow[]> {
    const cliente: Prisma.ClienteInternetWhereInput = { isEliminado: false };

    if (filters.zonaIds.length > 0) {
      cliente.facturacionZonaId = { in: filters.zonaIds };
    }

    if (filters.sectorIds.length > 0) {
      cliente.sectorId = { in: filters.sectorIds };
    }

    if (filters.clienteIds.length > 0) {
      cliente.id = { in: filters.clienteIds };
    }

    const records = await this.prisma.facturaInternet.findMany({
      where: {
        periodo: { in: filters.periodos },
        estadoFacturaInternet: { not: 'ANULADA' },
        cliente,
      },

      select: {
        id: true,
        clienteId: true,
        periodo: true,
        fechaPagoEsperada: true,
        montoPago: true,
        saldoPendiente: true,
        pagos: { select: { montoPagado: true } },
      },
    });

    return records.map((record) => ({
      facturaId: record.id,
      clienteId: record.clienteId,
      periodo: record.periodo,
      fechaPagoEsperada: record.fechaPagoEsperada,
      montoFactura: record.montoPago ?? 0,
      saldoPendiente: record.saldoPendiente ?? 0,
      cobrado: record.pagos.reduce(
        (total, pago) => total + pago.montoPagado,
        0,
      ),
    }));
  }

  async findClientes(clienteIds: number[]): Promise<MatrizPagosClienteInfo[]> {
    if (clienteIds.length === 0) {
      return [];
    }

    const clientes = await this.prisma.clienteInternet.findMany({
      where: { id: { in: clienteIds } },

      select: {
        id: true,
        nombre: true,
        apellidos: true,
        telefono: true,
        contactos: CONTACTOS_TELEFONO,
        contactoReferenciaTelefono: true,
        estadoCliente: true,
        facturacionZona: { select: { nombre: true } },
        sector: { select: { nombre: true } },
        servicioInternet: { select: { nombre: true } },
      },
    });

    return clientes.map((cliente) => ({
      clienteId: cliente.id,
      nombre: [cliente.nombre, cliente.apellidos]
        .filter(Boolean)
        .join(' ')
        .trim(),
      telefono: telefonoPrincipal(cliente.telefono, cliente.contactos),
      telefonoReferencia: cliente.contactoReferenciaTelefono,
      zona: cliente.facturacionZona?.nombre ?? null,
      sector: cliente.sector?.nombre ?? null,
      plan: cliente.servicioInternet?.nombre ?? null,
      estadoCliente: cliente.estadoCliente,
    }));
  }
}
