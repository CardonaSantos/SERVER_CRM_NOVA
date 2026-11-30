import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CarteraCicloQueryPort } from '../../domain/ports/cartera-ciclo-query.port';
import { ClienteDelCiclo } from '../../domain/read-models/cartera-ciclo.read-model';

@Injectable()
export class CarteraCicloPrismaQuery implements CarteraCicloQueryPort {
  constructor(private readonly prisma: PrismaService) {}

  async clientesFacturables(zonaId: number): Promise<ClienteDelCiclo[]> {
    const records = await this.prisma.clienteInternet.findMany({
      where: {
        facturacionZonaId: zonaId,
        isEliminado: false,
        desinstaladoEn: null,
        estadoCliente: 'ACTIVO',
        servicioInternetId: { not: null },
      },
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

  async nombreEmpresa(): Promise<string | null> {
    const empresa = await this.prisma.empresa.findFirst({
      select: { nombre: true },
      orderBy: { id: 'asc' },
    });
    return empresa?.nombre ?? null;
  }
}
