import { Injectable } from '@nestjs/common';

import { fechaNegocioDe } from 'src/common/reloj/fecha-negocio';
import { PrismaService } from 'src/prisma/prisma.service';

import { CalificacionQueryPort } from '../../domain/ports/calificacion-query.port';
import { PagoDeFactura } from '../../domain/read-models/credito.read-model';

@Injectable()
export class CalificacionPrismaQuery implements CalificacionQueryPort {
  constructor(private readonly prisma: PrismaService) {}

  async pagosPorFactura(clienteId: number): Promise<PagoDeFactura[] | null> {
    const cliente = await this.prisma.clienteInternet.findUnique({
      where: { id: clienteId },
      select: {
        facturaInternet: {
          where: { pagos: { some: {} } },
          orderBy: [{ fechaPagoEsperada: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            fechaPagoEsperada: true,
            pagos: {
              orderBy: { fechaPago: 'asc' },
              take: 1,
              select: { fechaPago: true },
            },
          },
        },
      },
    });
    if (!cliente) return null;

    return cliente.facturaInternet.map((f) => ({
      facturaId: f.id,
      fechaVencimiento: fechaNegocioDe(f.fechaPagoEsperada),
      fechaPagada: fechaNegocioDe(f.pagos[0].fechaPago),
    }));
  }
}
