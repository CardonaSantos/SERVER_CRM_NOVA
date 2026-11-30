import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CarteraCicloQueryPort } from '../../domain/ports/cartera-ciclo-query.port';
import {
  ClienteDelCiclo,
  FacturaPorRecordar,
} from '../../domain/read-models/cartera-ciclo.read-model';

const FACTURABLE = {
  isEliminado: false,
  desinstaladoEn: null,
  estadoCliente: 'ACTIVO',
  servicioInternetId: { not: null },
} satisfies Prisma.ClienteInternetWhereInput;

@Injectable()
export class CarteraCicloPrismaQuery implements CarteraCicloQueryPort {
  constructor(private readonly prisma: PrismaService) {}

  async clientesFacturables(zonaId: number): Promise<ClienteDelCiclo[]> {
    const records = await this.prisma.clienteInternet.findMany({
      where: { facturacionZonaId: zonaId, ...FACTURABLE },
      select: {
        id: true,
        nombre: true,
        apellidos: true,
        enviarRecordatorio: true,
      },
      orderBy: { id: 'asc' },
    });

    return records.map((r) => ({
      clienteId: r.id,
      nombre: r.nombre,
      apellidos: r.apellidos,
      enviarRecordatorio: r.enviarRecordatorio,
    }));
  }

  async facturasPorRecordar(zonaId: number): Promise<FacturaPorRecordar[]> {
    const records = await this.prisma.facturaInternet.findMany({
      where: {
        estadoFacturaInternet: { in: ['PENDIENTE', 'PARCIAL', 'VENCIDA'] },
        cliente: {
          facturacionZonaId: zonaId,
          enviarRecordatorio: true,
          ...FACTURABLE,
        },
      },
      select: {
        id: true,
        clienteId: true,
        periodo: true,
        fechaPagoEsperada: true,
        cliente: { select: { nombre: true, apellidos: true } },
      },
      orderBy: [{ clienteId: 'asc' }, { periodo: 'desc' }, { id: 'desc' }],
      distinct: ['clienteId'],
    });

    return records.map((r) => ({
      clienteId: r.clienteId,
      nombre: r.cliente.nombre,
      apellidos: r.cliente.apellidos,
      facturaId: r.id,
      periodo: r.periodo,
      fechaPagoEsperada: r.fechaPagoEsperada,
    }));
  }

  async nombreEmpresa(): Promise<string | null> {
    const empresa = await this.prisma.empresa.findFirst({
      select: { nombre: true },
      orderBy: { id: 'asc' },
    });
    return empresa?.nombre ?? null;
  }
}
