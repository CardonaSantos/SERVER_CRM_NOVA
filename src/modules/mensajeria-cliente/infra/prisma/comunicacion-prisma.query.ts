import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { ComunicacionQueryPort } from '../../domain/ports/comunicacion-query.port';
import { EstadoComunicacionReadModel } from '../../domain/read-models/comunicacion.read-model';
import { ComunicacionPrismaMapper } from './comunicacion-prisma.mapper';

@Injectable()
export class ComunicacionPrismaQuery implements ComunicacionQueryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findEstadoPorClave(
    claveIdempotencia: string,
  ): Promise<EstadoComunicacionReadModel | null> {
    const r = await this.prisma.comunicacionCliente.findUnique({
      where: { claveIdempotencia },
      select: {
        id: true,
        clienteId: true,
        tipo: true,
        estado: true,
        motivoEstado: true,
        intentos: true,
        programadaPara: true,
        primerIntentoEn: true,
        enviadaEn: true,
      },
    });
    if (!r) return null;
    return {
      id: r.id,
      clienteId: r.clienteId,
      tipo: ComunicacionPrismaMapper.tipo(r.tipo),
      estado: ComunicacionPrismaMapper.estado(r.estado),
      motivo: ComunicacionPrismaMapper.motivo(r.motivoEstado),
      intentos: r.intentos,
      programadaPara: r.programadaPara,
      primerIntentoEn: r.primerIntentoEn,
      enviadaEn: r.enviadaEn,
    };
  }
}
