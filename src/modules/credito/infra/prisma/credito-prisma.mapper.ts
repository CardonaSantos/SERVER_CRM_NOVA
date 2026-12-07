import { Prisma } from '@prisma/client';

import {
  EstadoCredito,
  EstadoCuota,
  EstadoMora,
  FrecuenciaPago,
  InteresTipo,
  OrigenCredito,
} from '../../domain/enums/credito.enum';
import {
  CreditoBase,
  CreditoConCuotas,
  CreditoConPagos,
  CuotaVista,
  PagoCreditoVista,
} from '../../domain/read-models/credito.read-model';

const num = (valor: Prisma.Decimal | number | null | undefined): number =>
  valor === null || valor === undefined ? 0 : Number(valor);

const nombreCompleto = (nombre: string, apellidos?: string | null): string =>
  [nombre, apellidos].filter(Boolean).join(' ').trim();

/** Qué pedir a Prisma para armar las vistas; un solo lugar para lista y detalle. */
export const CREDITO_INCLUDE_BASE = {
  cliente: { select: { nombre: true, apellidos: true } },
  creadoPor: { select: { id: true, nombre: true } },
  cuotas: {
    orderBy: { numeroCuota: 'asc' },
    include: { moras: { orderBy: { id: 'asc' } } },
  },
} satisfies Prisma.CreditoInclude;

export const CREDITO_INCLUDE_DETALLE = {
  ...CREDITO_INCLUDE_BASE,
  pagos: {
    orderBy: [{ fechaPago: 'desc' }, { id: 'desc' }],
    include: {
      registradoPor: { select: { id: true, nombre: true } },
      aplicaciones: {
        include: { cuota: { select: { numeroCuota: true } } },
        orderBy: { cuotaId: 'asc' },
      },
    },
  },
} satisfies Prisma.CreditoInclude;

export type CreditoRegistroBase = Prisma.CreditoGetPayload<{
  include: typeof CREDITO_INCLUDE_BASE;
}>;
export type CreditoRegistroDetalle = Prisma.CreditoGetPayload<{
  include: typeof CREDITO_INCLUDE_DETALLE;
}>;

export class CreditoPrismaMapper {
  static aBase(r: CreditoRegistroBase): CreditoBase {
    return {
      id: r.id,
      clienteId: r.clienteId,
      clienteNombre: nombreCompleto(r.cliente.nombre, r.cliente.apellidos),
      estado: r.estado as EstadoCredito,
      montoCapital: num(r.montoCapital),
      montoTotal: num(r.montoTotal),
      montoCuota: num(r.montoCuota),
      engancheMonto: num(r.engancheMonto),
      interesPorcentaje: num(r.interesPorcentaje),
      interesMoraPorcentaje: num(r.interesMoraPorcentaje),
      interesTipo: r.interesTipo as InteresTipo,
      plazoCuotas: r.plazoCuotas,
      frecuencia: r.frecuencia as FrecuenciaPago,
      intervaloDias: r.intervaloDias,
      fechaInicio: r.fechaInicio,
      fechaFinEstimada: r.fechaFinEstimada,
      origenCredito: r.origenCredito as OrigenCredito,
      observaciones: r.observaciones,
      creadoPor: r.creadoPor
        ? { id: r.creadoPor.id, nombre: r.creadoPor.nombre }
        : null,
      creadoEn: r.creadoEn,
    };
  }

  static aCuotas(r: CreditoRegistroBase): CuotaVista[] {
    return r.cuotas.map((c) => ({
      id: c.id,
      numeroCuota: c.numeroCuota,
      fechaVenc: c.fechaVenc,
      montoCapital: num(c.montoCapital),
      montoInteres: num(c.montoInteres),
      montoTotal: num(c.montoTotal),
      montoPagado: num(c.montoPagado),
      estado: c.estado as EstadoCuota,
      moras: c.moras.map((m) => ({
        id: m.id,
        diasMora: m.diasMora,
        interes: num(m.interes),
        estado: m.estado as EstadoMora,
        calculadoEn: m.calculadoEn,
        pagadoEn: m.pagadoEn,
      })),
    }));
  }

  static aConCuotas(r: CreditoRegistroBase): CreditoConCuotas {
    return { ...this.aBase(r), cuotas: this.aCuotas(r) };
  }

  static aConPagos(r: CreditoRegistroDetalle): CreditoConPagos {
    const pagos: PagoCreditoVista[] = r.pagos.map((p) => ({
      id: p.id,
      montoTotal: num(p.montoTotal),
      fechaPago: p.fechaPago,
      metodoPago: p.metodoPago,
      referencia: p.referencia,
      observacion: p.observacion,
      registradoPor: p.registradoPor
        ? { id: p.registradoPor.id, nombre: p.registradoPor.nombre }
        : null,
      aplicaciones: p.aplicaciones.map((a) => ({
        cuotaId: a.cuotaId,
        numeroCuota: a.cuota.numeroCuota,
        monto: num(a.monto),
      })),
    }));
    return { ...this.aConCuotas(r), pagos };
  }
}
