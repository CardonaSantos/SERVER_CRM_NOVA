import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { fechaNegocioDe } from 'src/common/reloj/fecha-negocio';
import { PrismaTransaccional } from 'src/common/transaccion/prisma-transaccional.service';

import {
  CambioCobro,
  CreditoCobroEntity,
} from '../../domain/entities/credito-cobro.entity';
import {
  EstadoCredito,
  EstadoCuota,
  EstadoMora,
} from '../../domain/enums/credito.enum';
import {
  CreditoCobroRepositoryPort,
  NuevoPagoCredito,
  PagoParaQuitar,
} from '../../domain/ports/credito-cobro-repository.port';

const aCentavos = (v: Prisma.Decimal | number): number =>
  Math.round(Number(v) * 100);
const aDecimal = (cent: number): string => (cent / 100).toFixed(2);

@Injectable()
export class CreditoCobroPrismaRepository
  implements CreditoCobroRepositoryPort
{
  constructor(private readonly transaccional: PrismaTransaccional) {}

  private get db() {
    return this.transaccional.cliente;
  }

  async bloquear(creditoId: number): Promise<void> {
    await this.db
      .$queryRaw`SELECT id FROM "Credito" WHERE id = ${creditoId} FOR UPDATE`;
  }

  async findById(creditoId: number): Promise<CreditoCobroEntity | null> {
    const r = await this.db.credito.findUnique({
      where: { id: creditoId },
      select: {
        id: true,
        estado: true,
        cuotas: {
          orderBy: { numeroCuota: 'asc' },
          select: {
            id: true,
            numeroCuota: true,
            fechaVenc: true,
            montoTotal: true,
            montoPagado: true,
            estado: true,
            moras: { select: { id: true, estado: true } },
          },
        },
      },
    });
    if (!r) return null;

    return CreditoCobroEntity.rehidratar({
      id: r.id,
      estado: r.estado as EstadoCredito,
      cuotas: r.cuotas.map((c) => ({
        id: c.id,
        numeroCuota: c.numeroCuota,
        venceDia: fechaNegocioDe(c.fechaVenc),
        totalCent: aCentavos(c.montoTotal),
        pagadoCent: aCentavos(c.montoPagado),
        estado: c.estado as EstadoCuota,
        moras: c.moras.map((m) => ({
          id: m.id,
          estado: m.estado as EstadoMora,
        })),
      })),
    });
  }

  async findPago(pagoId: number): Promise<PagoParaQuitar | null> {
    const r = await this.db.pagoCredito.findUnique({
      where: { id: pagoId },
      select: {
        id: true,
        creditoId: true,
        aplicaciones: { select: { cuotaId: true, monto: true } },
      },
    });
    return r
      ? {
          id: r.id,
          creditoId: r.creditoId,
          aplicaciones: r.aplicaciones.map((a) => ({
            cuotaId: a.cuotaId,
            montoCent: aCentavos(a.monto),
          })),
        }
      : null;
  }

  async findCreditoDeMora(moraId: number): Promise<number | null> {
    const r = await this.db.moraCredito.findUnique({
      where: { id: moraId },
      select: { cuota: { select: { creditoId: true } } },
    });
    return r ? r.cuota.creditoId : null;
  }

  async crearPago(pago: NuevoPagoCredito): Promise<number> {
    const creado = await this.db.pagoCredito.create({
      data: {
        creditoId: pago.creditoId,
        montoTotal: aDecimal(pago.montoCent),
        fechaPago: pago.fechaPago,
        metodoPago: pago.metodoPago,
        referencia: pago.referencia,
        observacion: pago.observacion,
        registradoPorId: pago.registradoPorId,
        aplicaciones: {
          create: { cuotaId: pago.cuotaId, monto: aDecimal(pago.montoCent) },
        },
      },
      select: { id: true },
    });
    return creado.id;
  }

  async eliminarPago(pagoId: number): Promise<void> {
    // Las aplicaciones se borran en cascada.
    await this.db.pagoCredito.delete({ where: { id: pagoId } });
  }

  async marcarMoraPagada(
    moraId: number,
    usuarioId: number,
    cuando: Date,
  ): Promise<void> {
    await this.db.moraCredito.update({
      where: { id: moraId },
      data: {
        estado: EstadoMora.PAGADA,
        pagadoEn: cuando,
        pagadoPorId: usuarioId,
      },
    });
  }

  async guardarCambio(creditoId: number, cambio: CambioCobro): Promise<void> {
    for (const cuota of cambio.cuotas) {
      await this.db.cuotaCredito.update({
        where: { id: cuota.id },
        data: { montoPagado: aDecimal(cuota.pagadoCent), estado: cuota.estado },
      });
    }
    await this.db.credito.update({
      where: { id: creditoId },
      data: { estado: cambio.estadoCredito },
    });
  }
}
