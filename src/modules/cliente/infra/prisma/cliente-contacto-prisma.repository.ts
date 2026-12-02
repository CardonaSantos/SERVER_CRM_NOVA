import { Injectable } from '@nestjs/common';
import { ClienteContacto } from '@prisma/client';
import { PrismaTransaccional } from 'src/common/transaccion/prisma-transaccional.service';
import { RelacionContactoCliente } from '../../domain/enums/relacion-contacto-cliente.enum';
import {
  ClienteContactoRepositoryPort,
  ContactoClienteReadModel,
} from '../../domain/ports/cliente-contacto-repository.port';
import { DatosContactoCliente } from '../../domain/policies/contacto.policy';

export const aContactoReadModel = (
  r: ClienteContacto,
): ContactoClienteReadModel => ({
  id: r.id,
  clienteId: r.clienteId,
  nombre: r.nombre,
  telefono: r.telefono,
  relacion: r.relacion as RelacionContactoCliente,
  whatsapp: r.whatsapp,
  nota: r.nota,
  creadoEn: r.creadoEn,
  actualizadoEn: r.actualizadoEn,
});

@Injectable()
export class ClienteContactoPrismaRepository
  implements ClienteContactoRepositoryPort
{
  constructor(private readonly transaccional: PrismaTransaccional) {}

  private get db() {
    return this.transaccional.cliente;
  }

  async listar(clienteId: number): Promise<ContactoClienteReadModel[]> {
    const filas = await this.db.clienteContacto.findMany({
      where: { clienteId },
      orderBy: { id: 'asc' },
    });

    return filas.map(aContactoReadModel);
  }

  contar(clienteId: number): Promise<number> {
    return this.db.clienteContacto.count({ where: { clienteId } });
  }

  async findById(
    clienteId: number,
    contactoId: number,
  ): Promise<ContactoClienteReadModel | null> {
    const fila = await this.db.clienteContacto.findFirst({
      where: { id: contactoId, clienteId },
    });

    return fila ? aContactoReadModel(fila) : null;
  }

  async crear(
    clienteId: number,
    datos: DatosContactoCliente,
  ): Promise<ContactoClienteReadModel> {
    return aContactoReadModel(
      await this.db.clienteContacto.create({ data: { clienteId, ...datos } }),
    );
  }

  async crearVarios(
    clienteId: number,
    datos: DatosContactoCliente[],
  ): Promise<void> {
    if (datos.length === 0) return;

    await this.db.clienteContacto.createMany({
      data: datos.map((d) => ({ clienteId, ...d })),
    });
  }

  async actualizar(
    contactoId: number,
    datos: DatosContactoCliente,
  ): Promise<ContactoClienteReadModel> {
    return aContactoReadModel(
      await this.db.clienteContacto.update({
        where: { id: contactoId },
        data: datos,
      }),
    );
  }

  async eliminar(contactoId: number): Promise<void> {
    await this.db.clienteContacto.delete({ where: { id: contactoId } });
  }
}
