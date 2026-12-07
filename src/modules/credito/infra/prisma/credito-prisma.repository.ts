import { Injectable } from '@nestjs/common';

import { inicioDiaNegocio } from 'src/common/reloj/fecha-negocio';
import { PrismaTransaccional } from 'src/common/transaccion/prisma-transaccional.service';

import { EstadoCredito, EstadoCuota } from '../../domain/enums/credito.enum';
import {
  CreditoRepositoryPort,
  NuevoCredito,
} from '../../domain/ports/credito-repository.port';

const aDecimal = (cent: number): string => (cent / 100).toFixed(2);

@Injectable()
export class CreditoPrismaRepository implements CreditoRepositoryPort {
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

  async crear(n: NuevoCredito): Promise<number> {
    const p = n.plan;
    const creado = await this.db.credito.create({
      data: {
        clienteId: n.clienteId,
        montoCapital: aDecimal(p.montoCapitalCent),
        engancheMonto: aDecimal(p.engancheCent),
        engancheFecha: n.engancheFecha
          ? inicioDiaNegocio(n.engancheFecha)
          : null,
        interesPorcentaje: p.interesPorcentaje,
        interesMoraPorcentaje: n.interesMoraPorcentaje,
        interesTipo: n.interesTipo,
        plazoCuotas: p.plazoCuotas,
        frecuencia: p.frecuencia,
        intervaloDias: p.intervaloDias,
        montoTotal: aDecimal(p.montoTotalCent),
        montoCuota: aDecimal(p.montoCuotaCent),
        estado: EstadoCredito.ACTIVO,
        fechaInicio: inicioDiaNegocio(n.fechaInicio),
        fechaFinEstimada: inicioDiaNegocio(p.fechaFin),
        origenCredito: n.origenCredito,
        observaciones: n.observaciones,
        creadoPorId: n.creadoPorId,
        cuotas: {
          create: p.cuotas.map((c) => ({
            numeroCuota: c.numeroCuota,
            fechaVenc: inicioDiaNegocio(c.venceDia),
            montoCapital: aDecimal(c.capitalCent),
            montoInteres: aDecimal(c.interesCent),
            montoTotal: aDecimal(c.capitalCent + c.interesCent),
            estado: EstadoCuota.PENDIENTE,
          })),
        },
      },
      select: { id: true },
    });
    return creado.id;
  }
}
