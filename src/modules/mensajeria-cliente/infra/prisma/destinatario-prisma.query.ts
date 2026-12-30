import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { ClienteDestinatario } from '../../domain/policies/destinatarios.policy';
import { telefonosQueReciben } from '../../domain/policies/telefonos-que-reciben.policy';
import { DestinatarioQueryPort } from '../../domain/ports/destinatario-query.port';

@Injectable()
export class DestinatarioPrismaQuery implements DestinatarioQueryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findByIds(clienteIds: number[]): Promise<ClienteDestinatario[]> {
    const records = await this.prisma.clienteInternet.findMany({
      where: { id: { in: clienteIds } },
      select: {
        id: true,
        telefono: true,
        isEliminado: true,
        whatsappActivo: true,
        enviarRecordatorio: true,
        contactos: {
          select: { telefono: true, whatsapp: true, esPrincipal: true },
          orderBy: [{ esPrincipal: 'desc' }, { id: 'asc' }],
        },
      },
    });

    return records.map((r) => ({
      id: r.id,
      telefono: telefonosQueReciben(r.telefono, r.contactos),
      eliminado: r.isEliminado,
      whatsappActivo: r.whatsappActivo,
      enviarRecordatorio: r.enviarRecordatorio,
    }));
  }
}
