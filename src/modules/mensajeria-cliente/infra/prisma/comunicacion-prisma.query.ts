import { Injectable } from '@nestjs/common';
import {
  EstadoComunicacionCliente,
  Prisma,
  TipoComunicacionCliente,
} from '@prisma/client';
import {
  aDesplazamiento,
  crearResultadoPaginado,
  Paginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { rangoDiasNegocio } from 'src/common/reloj/fecha-negocio';
import { PrismaService } from 'src/prisma/prisma.service';
import { deudaInformada } from '../../domain/policies/comunicacion.policy';
import { ComunicacionQueryPort } from '../../domain/ports/comunicacion-query.port';
import {
  ComunicacionClienteFiltros,
  ComunicacionClienteItem,
  EstadoComunicacionReadModel,
} from '../../domain/read-models/comunicacion.read-model';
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

  async findDeCliente(
    clienteId: number,
    filtros: ComunicacionClienteFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<ComunicacionClienteItem>> {
    const where = this.construirWhere(clienteId, filtros);
    const dir = filtros.sortDir ?? 'desc';

    const [records, total] = await this.prisma.$transaction([
      this.prisma.comunicacionCliente.findMany({
        where,
        select: {
          id: true,
          tipo: true,
          estado: true,
          motivoEstado: true,
          plantilla: true,
          destinos: true,
          intentos: true,
          errorCodigo: true,
          programadaPara: true,
          primerIntentoEn: true,
          enviadaEn: true,
          facturaInternetId: true,
          variables: true,
          creadoEn: true,
        },
        orderBy: [{ creadoEn: dir }, { id: dir }],
        ...aDesplazamiento(paginacion),
      }),
      this.prisma.comunicacionCliente.count({ where }),
    ]);

    const items = records.map((r) => ({
      id: r.id,
      tipo: ComunicacionPrismaMapper.tipo(r.tipo),
      estado: ComunicacionPrismaMapper.estado(r.estado),
      motivo: ComunicacionPrismaMapper.motivo(r.motivoEstado),
      plantilla: r.plantilla,
      destinos: r.destinos,
      intentos: r.intentos,
      errorCodigo: r.errorCodigo,
      programadaPara: r.programadaPara,
      primerIntentoEn: r.primerIntentoEn,
      enviadaEn: r.enviadaEn,
      facturaInternetId: r.facturaInternetId,
      deuda: deudaInformada(
        ComunicacionPrismaMapper.tipo(r.tipo),
        ComunicacionPrismaMapper.variables(r.variables),
      ),
      creadoEn: r.creadoEn,
    }));

    return crearResultadoPaginado(items, total, paginacion);
  }

  private construirWhere(
    clienteId: number,
    filtros: ComunicacionClienteFiltros,
  ): Prisma.ComunicacionClienteWhereInput {
    return {
      clienteId,
      ...(filtros.tipos?.length && {
        tipo: { in: filtros.tipos as string[] as TipoComunicacionCliente[] },
      }),
      ...(filtros.estados?.length && {
        estado: {
          in: filtros.estados as string[] as EstadoComunicacionCliente[],
        },
      }),
      ...((filtros.desde || filtros.hasta) && {
        creadoEn: rangoDiasNegocio(filtros.desde, filtros.hasta),
      }),
      ...(filtros.search && {
        plantilla: { contains: filtros.search, mode: 'insensitive' },
      }),
    };
  }
}
