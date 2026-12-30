import { telefonoPrincipal } from 'src/common/hexagonal/telefonos-cliente';
import { CONTACTOS_TELEFONO } from 'src/prisma/contactos-telefono.select';
import { Injectable } from '@nestjs/common';

import { PrismaTransaccional } from 'src/common/transaccion/prisma-transaccional.service';
import {
  formattFechaWithMinutes,
  formattShortFecha,
} from 'src/Utils/formattFecha.utils';

import { EstadoCredito } from '../../domain/enums/credito.enum';
import { DocumentoCreditoQueryPort } from '../../domain/ports/documento-credito-query.port';
import { DatosDocumento } from '../../domain/read-models/documento.read-model';

const num = (v: { toString(): string } | number | null | undefined): number =>
  v === null || v === undefined ? 0 : Number(v);

@Injectable()
export class DocumentoCreditoPrismaQuery implements DocumentoCreditoQueryPort {
  constructor(private readonly transaccional: PrismaTransaccional) {}

  private get db() {
    return this.transaccional.cliente;
  }

  async datosParaDocumento(creditoId: number): Promise<DatosDocumento | null> {
    const c = await this.db.credito.findUnique({
      where: { id: creditoId },
      include: {
        cliente: {
          include: {
            municipio: true,
            departamento: true,
            contactos: CONTACTOS_TELEFONO,
          },
        },
        cuotas: {
          orderBy: { numeroCuota: 'asc' },
          include: { moras: true },
        },
        pagos: { orderBy: [{ fechaPago: 'asc' }, { id: 'asc' }] },
      },
    });
    if (!c) return null;
    // Una empresa por base de datos.
    const empresa = await this.db.empresa.findFirst({
      select: { nombre: true, nit: true, direccion: true, telefono: true },
    });

    return {
      cliente: {
        id: c.cliente.id,
        nombre: c.cliente.nombre,
        apellidos: c.cliente.apellidos,
        dpi: c.cliente.dpi,
        telefono: telefonoPrincipal(c.cliente.telefono, c.cliente.contactos),
        direccion: c.cliente.direccion,
        municipio: c.cliente.municipio?.nombre ?? null,
        departamento: c.cliente.departamento?.nombre ?? null,
      },
      credito: {
        id: c.id,
        estado: c.estado as EstadoCredito,
        montoCapital: num(c.montoCapital),
        montoTotal: num(c.montoTotal),
        montoCuota: num(c.montoCuota),
        engancheMonto: num(c.engancheMonto),
        plazoCuotas: c.plazoCuotas,
        frecuencia: c.frecuencia,
        interesPorcentaje: num(c.interesPorcentaje),
        interesMoraPorcentaje: num(c.interesMoraPorcentaje),
        intervaloDias: c.intervaloDias,
        interesTipo: c.interesTipo,
        origenCredito: c.origenCredito,
        observaciones: c.observaciones,
        fechaInicio: formattShortFecha(c.fechaInicio),
        creadoEn: formattFechaWithMinutes(c.creadoEn),
      },
      cuotas: c.cuotas.map((q) => ({
        numeroCuota: q.numeroCuota,
        vence: formattShortFecha(q.fechaVenc),
        montoTotal: num(q.montoTotal),
        estado: q.estado,
        moras: q.moras.map((m) => ({
          diasMora: m.diasMora,
          interes: num(m.interes),
        })),
      })),
      pagos: c.pagos.map((p) => ({
        monto: num(p.montoTotal),
        fecha: formattFechaWithMinutes(p.fechaPago),
      })),
      empresa: {
        nombre: empresa?.nombre ?? '',
        nit: empresa?.nit ?? null,
        direccion: empresa?.direccion ?? null,
        telefono: empresa?.telefono ?? null,
      },
    };
  }
}
