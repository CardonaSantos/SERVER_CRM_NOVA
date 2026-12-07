import { Injectable } from '@nestjs/common';
import { Prisma, PlantillaLegal } from '@prisma/client';

import {
  aDesplazamiento,
  crearResultadoPaginado,
  Paginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { PrismaTransaccional } from 'src/common/transaccion/prisma-transaccional.service';

import { TipoPlantillaLegal } from '../../domain/enums/credito.enum';
import { PlantillaLegalRepositoryPort } from '../../domain/ports/plantilla-legal-repository.port';
import {
  CambiosPlantillaLegal,
  NuevaPlantillaLegal,
  PlantillaLegalFiltros,
  PlantillaLegalListItem,
  PlantillaLegalVista,
} from '../../domain/read-models/documento.read-model';

const aVista = (r: PlantillaLegal): PlantillaLegalVista => ({
  id: r.id,
  tipo: r.tipo as TipoPlantillaLegal,
  nombre: r.nombre,
  contenido: r.contenido,
  version: r.version,
  activa: r.activa,
  creadoEn: r.creadoEn,
  actualizadoEn: r.actualizadoEn,
});

@Injectable()
export class PlantillaLegalPrismaRepository
  implements PlantillaLegalRepositoryPort
{
  constructor(private readonly transaccional: PrismaTransaccional) {}

  private get db() {
    return this.transaccional.cliente;
  }

  async findMany(
    filtros: PlantillaLegalFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<PlantillaLegalListItem>> {
    const where: Prisma.PlantillaLegalWhereInput = {
      ...(filtros.tipo ? { tipo: filtros.tipo } : {}),
      ...(filtros.activa !== undefined ? { activa: filtros.activa } : {}),
      ...(filtros.search
        ? { nombre: { contains: filtros.search, mode: 'insensitive' } }
        : {}),
    };
    const [records, total] = await Promise.all([
      this.db.plantillaLegal.findMany({
        where,
        orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
        ...aDesplazamiento(paginacion),
      }),
      this.db.plantillaLegal.count({ where }),
    ]);

    return crearResultadoPaginado(
      records.map((r) => ({
        id: r.id,
        tipo: r.tipo as TipoPlantillaLegal,
        nombre: r.nombre,
        version: r.version,
        activa: r.activa,
        creadoEn: r.creadoEn,
        actualizadoEn: r.actualizadoEn,
      })),
      total,
      paginacion,
    );
  }

  async findById(id: number): Promise<PlantillaLegalVista | null> {
    const r = await this.db.plantillaLegal.findUnique({ where: { id } });
    return r ? aVista(r) : null;
  }

  async create(nueva: NuevaPlantillaLegal): Promise<PlantillaLegalVista> {
    return aVista(await this.db.plantillaLegal.create({ data: { ...nueva } }));
  }

  async update(
    id: number,
    cambios: CambiosPlantillaLegal,
  ): Promise<PlantillaLegalVista | null> {
    const { count } = await this.db.plantillaLegal.updateMany({
      where: { id },
      data: { ...cambios },
    });
    return count === 0 ? null : this.findById(id);
  }

  async setActiva(
    id: number,
    activa: boolean,
  ): Promise<PlantillaLegalVista | null> {
    const { count } = await this.db.plantillaLegal.updateMany({
      where: { id },
      data: { activa },
    });
    return count === 0 ? null : this.findById(id);
  }
}
