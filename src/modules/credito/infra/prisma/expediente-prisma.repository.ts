import { Injectable } from '@nestjs/common';

import { PrismaTransaccional } from 'src/common/transaccion/prisma-transaccional.service';

import { TipoArchivoExpediente } from '../../domain/enums/credito.enum';
import { ExpedienteRepositoryPort } from '../../domain/ports/expediente-repository.port';
import {
  DatosExpediente,
  ExpedienteVista,
  NuevoArchivoExpediente,
  UbicacionArchivo,
} from '../../domain/read-models/expediente.read-model';

const ESTADO_LISTO = 'LISTO';
const ESTADO_ELIMINADO = 'ELIMINADO';

@Injectable()
export class ExpedientePrismaRepository implements ExpedienteRepositoryPort {
  constructor(private readonly transaccional: PrismaTransaccional) {}

  private get db() {
    return this.transaccional.cliente;
  }

  async clienteExiste(clienteId: number): Promise<boolean> {
    const cliente = await this.db.clienteInternet.findUnique({
      where: { id: clienteId },
      select: { id: true },
    });
    return cliente !== null;
  }

  async findByCliente(clienteId: number): Promise<ExpedienteVista | null> {
    const r = await this.db.clienteExpediente.findUnique({
      where: { clienteId },
      include: {
        referencias: { orderBy: { id: 'asc' } },
        archivos: {
          where: { eliminadoAt: null },
          orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
        },
      },
    });
    if (!r) return null;

    return {
      id: r.id,
      clienteId: r.clienteId,
      fuenteIngresos: r.fuenteIngresos,
      tieneDeudas: r.tieneDeudas,
      detalleDeudas: r.detalleDeudas,
      referencias: r.referencias.map((x) => ({
        id: x.id,
        nombre: x.nombre,
        telefono: x.telefono,
        relacion: x.relacion,
      })),
      archivos: r.archivos.map((a) => ({
        id: a.id,
        tipo: a.tipo as TipoArchivoExpediente,
        url: a.url,
        descripcion: a.descripcion,
        mimeType: a.mimeType,
        size: a.size,
        creadoEn: a.creadoEn,
      })),
      creadoEn: r.creadoEn,
      actualizadoEn: r.actualizadoEn,
    };
  }

  async guardarDatos(
    clienteId: number,
    datos: DatosExpediente,
  ): Promise<number> {
    const campos = {
      fuenteIngresos: datos.fuenteIngresos,
      tieneDeudas: datos.tieneDeudas,
      detalleDeudas: datos.detalleDeudas,
    };
    const expediente = await this.db.clienteExpediente.upsert({
      where: { clienteId },
      create: { clienteId, ...campos },
      update: campos,
      select: { id: true },
    });

    await this.db.clienteReferencia.deleteMany({
      where: { expedienteId: expediente.id },
    });
    if (datos.referencias.length > 0) {
      await this.db.clienteReferencia.createMany({
        data: datos.referencias.map((r) => ({
          expedienteId: expediente.id,
          nombre: r.nombre,
          telefono: r.telefono,
          relacion: r.relacion,
        })),
      });
    }
    return expediente.id;
  }

  async asegurar(clienteId: number): Promise<number> {
    const expediente = await this.db.clienteExpediente.upsert({
      where: { clienteId },
      create: { clienteId },
      update: {},
      select: { id: true },
    });
    return expediente.id;
  }

  contarArchivos(expedienteId: number): Promise<number> {
    return this.db.clienteArchivo.count({
      where: { expedienteId, eliminadoAt: null },
    });
  }

  async agregarArchivos(
    expedienteId: number,
    archivos: readonly NuevoArchivoExpediente[],
  ): Promise<void> {
    await this.db.clienteArchivo.createMany({
      data: archivos.map((a) => ({
        expedienteId,
        tipo: a.tipo,
        url: a.url,
        descripcion: a.descripcion,
        key: a.key,
        bucket: a.bucket,
        mimeType: a.mimeType,
        size: a.size,
        estado: ESTADO_LISTO,
      })),
    });
  }

  async findArchivo(
    clienteId: number,
    archivoId: number,
  ): Promise<UbicacionArchivo | null> {
    const archivo = await this.db.clienteArchivo.findFirst({
      where: {
        id: archivoId,
        eliminadoAt: null,
        expediente: { clienteId },
      },
      select: { bucket: true, key: true },
    });
    return archivo;
  }

  async eliminarArchivo(archivoId: number): Promise<void> {
    await this.db.clienteArchivo.update({
      where: { id: archivoId },
      data: { estado: ESTADO_ELIMINADO, eliminadoAt: new Date() },
    });
  }

  async eliminar(clienteId: number): Promise<UbicacionArchivo[] | null> {
    const expediente = await this.db.clienteExpediente.findUnique({
      where: { clienteId },
      select: {
        id: true,
        archivos: {
          where: { eliminadoAt: null },
          select: { bucket: true, key: true },
        },
      },
    });
    if (!expediente) return null;

    await this.db.clienteArchivo.deleteMany({
      where: { expedienteId: expediente.id },
    });
    await this.db.clienteReferencia.deleteMany({
      where: { expedienteId: expediente.id },
    });
    await this.db.clienteExpediente.delete({ where: { id: expediente.id } });
    return expediente.archivos;
  }
}
