import { CicloFacturacionZona } from '../../domain/policies/reactivacion.policy';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { inicioDiaNegocio } from 'src/common/reloj/fecha-negocio';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  CarteraMoraQueryPort,
  ClienteElegibleMora,
  ClienteParaCorte,
} from '../../domain/ports/cartera-mora-query.port';
import { AccesoPppoeCorte } from '../../domain/policies/cuenta-corte.policy';
import { ResumenMora } from '../../domain/policies/morosidad.policy';
import { SituacionCobranzaCliente } from '../../domain/policies/seguimiento-caso.policy';

/** Accesos que todavía son del cliente; BAJA es un ciclo terminado. */
const ESTADOS_ACCESO_VIGENTE = [
  'PENDIENTE',
  'CONFIGURANDO',
  'ACTIVO',
  'SUSPENDIDO',
] as const;

/** Solo lectura de tablas de clientes, facturas y PPPoE (estándar §4.7). */
@Injectable()
export class CarteraMoraPrismaQuery implements CarteraMoraQueryPort {
  constructor(private readonly prisma: PrismaService) {}

  async clientesElegibles(
    zonaId: number,
    pagina: { despuesDeId: number; limite: number },
  ): Promise<ClienteElegibleMora[]> {
    const records = await this.prisma.clienteInternet.findMany({
      where: {
        id: { gt: pagina.despuesDeId },
        facturacionZonaId: zonaId,
        isEliminado: false,
        desinstaladoEn: null,
        estadoCliente: 'ACTIVO',
        excluirCorteAutomatico: false,
      },
      select: { id: true, nombre: true, apellidos: true },
      orderBy: { id: 'asc' },
      take: pagina.limite,
    });
    return records.map((r) => ({
      clienteId: r.id,
      nombre: [r.nombre, r.apellidos].filter(Boolean).join(' ').trim(),
    }));
  }

  async resumenesMora(
    clienteIds: readonly number[],
    fechaOperativa: string,
  ): Promise<Map<number, ResumenMora>> {
    if (clienteIds.length === 0) return new Map();

    // Vencida: pendiente, parcial o vencida (sin anuladas) con fecha de pago antes de hoy en Guatemala.
    const filas = await this.prisma.$queryRaw<
      {
        clienteId: number;
        vencidas: number;
        monto: number;
        masAntigua: number;
      }[]
    >(Prisma.sql`
      SELECT "clienteId",
             COUNT(*)::int AS "vencidas",
             COALESCE(SUM("saldoPendiente"), 0)::float8 AS "monto",
             (ARRAY_AGG("id" ORDER BY "fechaPagoEsperada", "id"))[1] AS "masAntigua"
      FROM "FacturaInternet"
      WHERE "clienteId" = ANY(${[...clienteIds]}::int[])
        AND "estadoFacturaInternet" IN ('PENDIENTE', 'PARCIAL', 'VENCIDA')
        AND "fechaPagoEsperada" < ${inicioDiaNegocio(fechaOperativa)}
      GROUP BY "clienteId"
    `);

    return new Map(
      filas.map((f) => [
        f.clienteId,
        {
          facturasVencidas: f.vencidas,
          montoVencido: Math.round(f.monto * 100) / 100,
          facturaMasAntiguaId: f.masAntigua,
        },
      ]),
    );
  }

  async situaciones(
    clienteIds: readonly number[],
  ): Promise<Map<number, SituacionCobranzaCliente>> {
    if (clienteIds.length === 0) return new Map();
    const records = await this.prisma.clienteInternet.findMany({
      where: { id: { in: [...clienteIds] } },
      select: {
        id: true,
        facturacionZonaId: true,
        isEliminado: true,
        desinstaladoEn: true,
        estadoCliente: true,
        excluirCorteAutomatico: true,
      },
    });
    return new Map(
      records.map((r) => [
        r.id,
        {
          clienteId: r.id,
          facturacionZonaId: r.facturacionZonaId,
          eliminado: r.isEliminado,
          desinstalado: r.desinstaladoEn !== null,
          activo: r.estadoCliente === 'ACTIVO',
          excluidoDelCorte: r.excluirCorteAutomatico,
        },
      ]),
    );
  }

  async ciclosFacturacion(
    zonaIds: readonly number[],
  ): Promise<Map<number, CicloFacturacionZona>> {
    if (zonaIds.length === 0) return new Map();
    const zonas = await this.prisma.facturacionZona.findMany({
      where: { id: { in: [...zonaIds] }, eliminadoEn: null },
      select: { id: true, diaGeneracionFactura: true, diaPago: true },
    });
    return new Map(
      zonas.map((z) => [
        z.id,
        { diaGeneracion: z.diaGeneracionFactura, diaPago: z.diaPago },
      ]),
    );
  }

  async clientesConFactura(
    pares: ReadonlyArray<{ clienteId: number; periodo: string }>,
  ): Promise<Set<number>> {
    if (pares.length === 0) return new Set();
    const facturas = await this.prisma.facturaInternet.findMany({
      where: {
        OR: pares.map((p) => ({ clienteId: p.clienteId, periodo: p.periodo })),
      },
      select: { clienteId: true },
    });
    return new Set(
      facturas.flatMap((f) => (f.clienteId === null ? [] : [f.clienteId])),
    );
  }

  async clientesParaCorte(
    clienteIds: readonly number[],
  ): Promise<Map<number, ClienteParaCorte>> {
    if (clienteIds.length === 0) return new Map();
    const records = await this.prisma.clienteInternet.findMany({
      where: { id: { in: [...clienteIds] } },
      select: { id: true, nombre: true, apellidos: true, empresaId: true },
    });
    return new Map(
      records.map((r) => [
        r.id,
        {
          empresaId: r.empresaId,
          nombre: [r.nombre, r.apellidos].filter(Boolean).join(' ').trim(),
        },
      ]),
    );
  }

  async accesosPppoe(
    clienteIds: readonly number[],
  ): Promise<Map<number, AccesoPppoeCorte[]>> {
    const resultado = new Map<number, AccesoPppoeCorte[]>();
    if (clienteIds.length === 0) return resultado;

    const records = await this.prisma.clienteAccesoInternet.findMany({
      where: {
        clienteId: { in: [...clienteIds] },
        metodoAutenticacion: 'PPPOE',
        estado: { in: [...ESTADOS_ACCESO_VIGENTE] },
      },
      select: {
        id: true,
        clienteId: true,
        estado: true,
        cuentaPppoe: {
          select: {
            id: true,
            estado: true,
            perfilHomologacion: { select: { mikrotikRouterId: true } },
          },
        },
      },
      orderBy: { id: 'asc' },
    });

    for (const r of records) {
      const lista = resultado.get(r.clienteId) ?? [];
      lista.push({
        accesoInternetId: r.id,
        accesoActivo: r.estado === 'ACTIVO',
        cuentaPppoeId: r.cuentaPppoe?.id ?? null,
        cuentaActiva: r.cuentaPppoe?.estado === 'ACTIVA',
        cuentaEnError: r.cuentaPppoe?.estado === 'ERROR',
        cuentaSuspendida: r.cuentaPppoe?.estado === 'SUSPENDIDA',
        mikrotikRouterId:
          r.cuentaPppoe?.perfilHomologacion.mikrotikRouterId ?? null,
      });
      resultado.set(r.clienteId, lista);
    }
    return resultado;
  }
}
