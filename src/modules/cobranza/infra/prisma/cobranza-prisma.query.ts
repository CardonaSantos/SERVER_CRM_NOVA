import { Injectable } from '@nestjs/common';
import {
  EstadoCasoMora as EstadoCasoPrisma,
  EstadoLoteCorte as EstadoLotePrisma,
  Prisma,
} from '@prisma/client';
import {
  aDesplazamiento,
  crearResultadoPaginado,
  Paginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { rangoDiasNegocio } from 'src/common/reloj/fecha-negocio';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  EstadoAvisoMora,
  EstadoCasoMora,
  MotivoCierreCasoMora,
} from '../../domain/enums/caso-mora.enum';
import {
  EstadoLoteCorte,
  EstadoRenglonCorte,
  ModoLoteCorte,
  OrigenLoteCorte,
  TipoEventoLoteCorte,
} from '../../domain/enums/lote-corte.enum';
import {
  OrdenCasosMora,
  OrdenLotesCorte,
} from '../../domain/enums/orden-cobranza.enum';
import { CobranzaQueryPort } from '../../domain/ports/cobranza-query.port';
import {
  CasoMoraDetalle,
  CasoMoraFiltros,
  CasoMoraListItem,
  Referencia,
  ContadoresCasos,
  FiltrosContadoresCasos,
} from '../../domain/read-models/caso-mora.read-model';
import {
  ConteoRenglones,
  LoteCorteDetalle,
  LoteCorteFiltros,
  LoteCorteListItem,
  ContadoresLotes,
  FiltrosContadoresLotes,
} from '../../domain/read-models/lote-corte.read-model';
import { CobranzaPrismaMapper } from './cobranza-prisma.mapper';

const ORDEN_CASOS: Record<
  OrdenCasosMora,
  (dir: Prisma.SortOrder) => Prisma.CasoMoraOrderByWithRelationInput[]
> = {
  [OrdenCasosMora.CREADO_EN]: (dir) => [{ creadoEn: dir }, { id: dir }],
  [OrdenCasosMora.CORTAR_DESDE]: (dir) => [
    { cortarDesde: { sort: dir, nulls: 'last' } },
    { id: dir },
  ],
  [OrdenCasosMora.MONTO_VENCIDO]: (dir) => [{ montoVencido: dir }, { id: dir }],
};

const ORDEN_LOTES: Record<
  OrdenLotesCorte,
  (dir: Prisma.SortOrder) => Prisma.LoteCorteOrderByWithRelationInput[]
> = {
  [OrdenLotesCorte.FECHA_OPERATIVA]: (dir) => [
    { fechaOperativa: dir },
    { id: dir },
  ],
  [OrdenLotesCorte.CREADO_EN]: (dir) => [{ creadoEn: dir }, { id: dir }],
};

const SELECT_CASO = {
  id: true,
  estado: true,
  estadoAviso: true,
  facturasVencidas: true,
  montoVencido: true,
  umbralAplicado: true,
  diasGraciaAplicados: true,
  avisoEnviadoEn: true,
  avisoPrimerIntentoEn: true,
  cortarDesde: true,
  suspendidoEn: true,
  cerradoEn: true,
  motivoCierre: true,
  creadoEn: true,
  cliente: { select: { id: true, nombre: true, apellidos: true } },
  facturacionZona: { select: { id: true, nombre: true } },
} satisfies Prisma.CasoMoraSelect;

const SELECT_LOTE = {
  id: true,
  fechaOperativa: true,
  origen: true,
  modo: true,
  estado: true,
  creadoPorId: true,
  aprobadoPorId: true,
  aprobadoEn: true,
  ejecucionIniciadaEn: true,
  ejecucionTerminadaEn: true,
  canceladoEn: true,
  creadoEn: true,
  facturacionZona: { select: { id: true, nombre: true } },
} satisfies Prisma.LoteCorteSelect;

type CasoRecord = Prisma.CasoMoraGetPayload<{ select: typeof SELECT_CASO }>;
type LoteRecord = Prisma.LoteCorteGetPayload<{ select: typeof SELECT_LOTE }>;

/** Quien sale del lote sin cortarse no cuenta en su monto. */
const SIN_COBRAR: readonly EstadoRenglonCorte[] = [
  EstadoRenglonCorte.EXCLUIDO,
  EstadoRenglonCorte.OMITIDO_PAGADO,
  EstadoRenglonCorte.OMITIDO_NO_APLICA,
];

const aCentavos = (monto: number) => Math.round(monto * 100) / 100;

@Injectable()
export class CobranzaPrismaQuery implements CobranzaQueryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findCasos(
    filtros: CasoMoraFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<CasoMoraListItem>> {
    const where = this.whereCasos(filtros);
    const orden = ORDEN_CASOS[filtros.sortBy ?? OrdenCasosMora.CREADO_EN];

    const [records, total] = await this.prisma.$transaction([
      this.prisma.casoMora.findMany({
        where,
        select: SELECT_CASO,
        orderBy: orden(filtros.sortDir ?? 'desc'),
        ...aDesplazamiento(paginacion),
      }),
      this.prisma.casoMora.count({ where }),
    ]);

    return crearResultadoPaginado(records.map(aCaso), total, paginacion);
  }

  async contarCasos(filtros: FiltrosContadoresCasos): Promise<ContadoresCasos> {
    const grupos = await this.prisma.casoMora.groupBy({
      by: ['estado'],
      where: this.whereCasos(filtros),
      _count: { _all: true },
      _sum: { montoVencido: true },
    });
    const porEstado = Object.fromEntries(
      Object.values(EstadoCasoMora).map((e) => [
        e,
        { cantidad: 0, montoVencido: 0 },
      ]),
    ) as ContadoresCasos['porEstado'];
    for (const g of grupos) {
      porEstado[g.estado as EstadoCasoMora] = {
        cantidad: g._count._all,
        montoVencido: aCentavos(Number(g._sum.montoVencido ?? 0)),
      };
    }
    const cifras = Object.values(porEstado);

    return {
      porEstado,
      total: {
        cantidad: cifras.reduce((n, c) => n + c.cantidad, 0),
        montoVencido: aCentavos(cifras.reduce((n, c) => n + c.montoVencido, 0)),
      },
    };
  }

  async contarLotes(filtros: FiltrosContadoresLotes): Promise<ContadoresLotes> {
    const grupos = await this.prisma.loteCorte.groupBy({
      by: ['estado'],
      where: this.whereLotes(filtros),
      _count: { _all: true },
    });
    const porEstado = Object.fromEntries(
      Object.values(EstadoLoteCorte).map((e) => [e, 0]),
    ) as ContadoresLotes['porEstado'];
    for (const g of grupos) {
      porEstado[g.estado as EstadoLoteCorte] = g._count._all;
    }

    return {
      porEstado,
      total: grupos.reduce((n, g) => n + g._count._all, 0),
    };
  }

  async findCaso(id: number): Promise<CasoMoraDetalle | null> {
    const r = await this.prisma.casoMora.findUnique({
      where: { id },
      select: {
        ...SELECT_CASO,
        facturaMasAntiguaId: true,
        cerradoPorId: true,
        comentarioCierre: true,
        renglones: {
          select: {
            id: true,
            loteCorteId: true,
            estado: true,
            errorCodigo: true,
            lote: { select: { fechaOperativa: true, modo: true } },
          },
          orderBy: { id: 'desc' },
        },
      },
    });
    if (!r) return null;

    const quien = await this.usuarios([r.cerradoPorId]);

    return {
      ...aCaso(r),
      cerradoPor: quien(r.cerradoPorId),
      facturaMasAntiguaId: r.facturaMasAntiguaId,
      cerradoPorId: r.cerradoPorId,
      comentarioCierre: r.comentarioCierre,
      renglones: r.renglones.map((g) => ({
        id: g.id,
        loteCorteId: g.loteCorteId,
        fechaLote: CobranzaPrismaMapper.aFecha(g.lote.fechaOperativa)!,
        modoLote: g.lote.modo as ModoLoteCorte,
        estado: g.estado as EstadoRenglonCorte,
        errorCodigo: g.errorCodigo,
      })),
    };
  }

  async findLotes(
    filtros: LoteCorteFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<LoteCorteListItem>> {
    const where = this.whereLotes(filtros);
    const orden =
      ORDEN_LOTES[filtros.sortBy ?? OrdenLotesCorte.FECHA_OPERATIVA];

    const [records, total] = await this.prisma.$transaction([
      this.prisma.loteCorte.findMany({
        where,
        select: SELECT_LOTE,
        orderBy: orden(filtros.sortDir ?? 'desc'),
        ...aDesplazamiento(paginacion),
      }),
      this.prisma.loteCorte.count({ where }),
    ]);
    const conteos = await this.contarRenglones(records.map((r) => r.id));
    const quien = await this.usuarios(
      records.flatMap((r) => [r.creadoPorId, r.aprobadoPorId]),
    );

    return crearResultadoPaginado(
      records.map((r) => aLote(r, conteos.get(r.id), quien)),
      total,
      paginacion,
    );
  }

  async findLote(id: number): Promise<LoteCorteDetalle | null> {
    const r = await this.prisma.loteCorte.findUnique({
      where: { id },
      select: {
        ...SELECT_LOTE,
        ejecutadoPorId: true,
        canceladoPorId: true,
        motivoCancelacion: true,
        renglones: {
          select: {
            id: true,
            casoMoraId: true,
            cuentaPppoeId: true,
            mikrotikRouterId: true,
            estado: true,
            facturasVencidas: true,
            montoVencido: true,
            sinAviso: true,
            intentos: true,
            pppoeOperacionId: true,
            errorCodigo: true,
            errorMensaje: true,
            excluidoPorId: true,
            excluidoEn: true,
            motivoExclusion: true,
            cliente: { select: { id: true, nombre: true, apellidos: true } },
          },
          orderBy: { id: 'asc' },
        },
        eventos: {
          select: {
            id: true,
            tipo: true,
            renglonCorteId: true,
            usuarioId: true,
            detalle: true,
            creadoEn: true,
          },
          orderBy: { id: 'asc' },
        },
      },
    });
    if (!r) return null;

    const routerIds = [
      ...new Set(
        r.renglones
          .map((g) => g.mikrotikRouterId)
          .filter((v): v is number => v !== null),
      ),
    ];
    const routers = new Map(
      (
        await this.prisma.mikrotikRouter.findMany({
          where: { id: { in: routerIds } },
          select: { id: true, nombre: true },
        })
      ).map((m) => [m.id, m.nombre]),
    );
    const quien = await this.usuarios([
      r.creadoPorId,
      r.aprobadoPorId,
      r.ejecutadoPorId,
      r.canceladoPorId,
      ...r.renglones.map((g) => g.excluidoPorId),
      ...r.eventos.map((e) => e.usuarioId),
    ]);
    const conteo = vacio();
    for (const g of r.renglones) {
      sumar(conteo, g.estado as EstadoRenglonCorte, 1, Number(g.montoVencido));
    }

    return {
      ...aLote(r, conteo, quien),
      ejecutadoPorId: r.ejecutadoPorId,
      ejecutadoPor: quien(r.ejecutadoPorId),
      canceladoPorId: r.canceladoPorId,
      canceladoPor: quien(r.canceladoPorId),
      motivoCancelacion: r.motivoCancelacion,
      detalleRenglones: r.renglones.map((g) => ({
        id: g.id,
        casoMoraId: g.casoMoraId,
        cliente: { id: g.cliente.id, nombre: nombreCliente(g.cliente) },
        router:
          g.mikrotikRouterId === null
            ? null
            : {
                id: g.mikrotikRouterId,
                nombre: routers.get(g.mikrotikRouterId) ?? '',
              },
        cuentaPppoeId: g.cuentaPppoeId,
        estado: g.estado as EstadoRenglonCorte,
        facturasVencidas: g.facturasVencidas,
        montoVencido: Number(g.montoVencido),
        sinAviso: g.sinAviso,
        intentos: g.intentos,
        pppoeOperacionId: g.pppoeOperacionId,
        errorCodigo: g.errorCodigo,
        errorMensaje: g.errorMensaje,
        excluidoPorId: g.excluidoPorId,
        excluidoPor: quien(g.excluidoPorId),
        excluidoEn: g.excluidoEn,
        motivoExclusion: g.motivoExclusion,
      })),
      eventos: r.eventos.map((e) => ({
        id: e.id,
        tipo: e.tipo as TipoEventoLoteCorte,
        renglonCorteId: e.renglonCorteId,
        usuarioId: e.usuarioId,
        usuario: quien(e.usuarioId),
        detalle: esObjeto(e.detalle) ? e.detalle : null,
        creadoEn: e.creadoEn,
      })),
    };
  }

  /** Los nombres de quienes figuran por id, en una sola consulta (solo lectura, estándar §4.7). */
  private async usuarios(ids: readonly (number | null)[]): Promise<Quien> {
    const unicos = [...new Set(ids.filter((v): v is number => v !== null))];
    const lista = unicos.length
      ? await this.prisma.usuario.findMany({
          where: { id: { in: unicos } },
          select: { id: true, nombre: true },
        })
      : [];
    const porId = new Map(lista.map((u) => [u.id, u]));
    return (id) => (id === null ? null : (porId.get(id) ?? null));
  }

  private whereCasos(f: CasoMoraFiltros): Prisma.CasoMoraWhereInput {
    const search = f.search?.trim();
    return {
      ...(f.estados?.length && {
        estado: { in: f.estados as string[] as EstadoCasoPrisma[] },
      }),
      ...(f.zonaId !== undefined && { facturacionZonaId: f.zonaId }),
      ...(f.clienteId !== undefined && { clienteId: f.clienteId }),
      ...(f.simulados !== undefined && {
        estadoAviso: f.simulados
          ? 'OMITIDO_SIMULACION'
          : { not: 'OMITIDO_SIMULACION' },
      }),
      ...((f.desde || f.hasta) && {
        creadoEn: rangoDiasNegocio(f.desde, f.hasta),
      }),
      ...(search && {
        cliente: {
          OR: [
            { nombre: { contains: search, mode: 'insensitive' } },
            { apellidos: { contains: search, mode: 'insensitive' } },
          ],
        },
      }),
    };
  }

  private whereLotes(f: LoteCorteFiltros): Prisma.LoteCorteWhereInput {
    return {
      ...(f.estados?.length && {
        estado: { in: f.estados as string[] as EstadoLotePrisma[] },
      }),
      ...(f.modo && { modo: f.modo }),
      ...(f.zonaId !== undefined && { facturacionZonaId: f.zonaId }),
      ...((f.desde || f.hasta) && {
        fechaOperativa: {
          ...(f.desde && { gte: CobranzaPrismaMapper.deFecha(f.desde)! }),
          ...(f.hasta && { lte: CobranzaPrismaMapper.deFecha(f.hasta)! }),
        },
      }),
    };
  }

  private async contarRenglones(
    loteIds: number[],
  ): Promise<Map<number, ConteoRenglones>> {
    const conteos = new Map<number, ConteoRenglones>();
    if (loteIds.length === 0) return conteos;

    const grupos = await this.prisma.renglonCorte.groupBy({
      by: ['loteCorteId', 'estado'],
      where: { loteCorteId: { in: loteIds } },
      _count: { _all: true },
      _sum: { montoVencido: true },
    });
    for (const g of grupos) {
      const conteo = conteos.get(g.loteCorteId) ?? vacio();
      sumar(
        conteo,
        g.estado as EstadoRenglonCorte,
        g._count._all,
        Number(g._sum.montoVencido ?? 0),
      );
      conteos.set(g.loteCorteId, conteo);
    }
    return conteos;
  }
}

function aCaso(r: CasoRecord): CasoMoraListItem {
  return {
    id: r.id,
    cliente: { id: r.cliente.id, nombre: nombreCliente(r.cliente) },
    zona: { id: r.facturacionZona.id, nombre: r.facturacionZona.nombre },
    estado: r.estado as EstadoCasoMora,
    estadoAviso: r.estadoAviso as EstadoAvisoMora,
    facturasVencidas: r.facturasVencidas,
    montoVencido: Number(r.montoVencido),
    umbralAplicado: r.umbralAplicado,
    diasGraciaAplicados: r.diasGraciaAplicados,
    avisoEnviadoEn: r.avisoEnviadoEn,
    avisoPrimerIntentoEn: r.avisoPrimerIntentoEn,
    cortarDesde: CobranzaPrismaMapper.aFecha(r.cortarDesde),
    suspendidoEn: r.suspendidoEn,
    cerradoEn: r.cerradoEn,
    motivoCierre: r.motivoCierre as MotivoCierreCasoMora | null,
    creadoEn: r.creadoEn,
  };
}

type Quien = (id: number | null) => Referencia | null;

function aLote(
  r: LoteRecord,
  conteo: ConteoRenglones | undefined,
  quien: Quien,
): LoteCorteListItem {
  return {
    id: r.id,
    zona: { id: r.facturacionZona.id, nombre: r.facturacionZona.nombre },
    fechaOperativa: CobranzaPrismaMapper.aFecha(r.fechaOperativa)!,
    origen: r.origen as OrigenLoteCorte,
    modo: r.modo as ModoLoteCorte,
    estado: r.estado as EstadoLoteCorte,
    renglones: conteo ?? vacio(),
    creadoPorId: r.creadoPorId,
    creadoPor: quien(r.creadoPorId),
    aprobadoPorId: r.aprobadoPorId,
    aprobadoPor: quien(r.aprobadoPorId),
    aprobadoEn: r.aprobadoEn,
    ejecucionIniciadaEn: r.ejecucionIniciadaEn,
    ejecucionTerminadaEn: r.ejecucionTerminadaEn,
    canceladoEn: r.canceladoEn,
    creadoEn: r.creadoEn,
  };
}

function vacio(): ConteoRenglones {
  const porEstado = Object.fromEntries(
    Object.values(EstadoRenglonCorte).map((e) => [e, 0]),
  ) as Record<EstadoRenglonCorte, number>;
  return { total: 0, porEstado, montoVencido: 0 };
}

function sumar(
  conteo: ConteoRenglones,
  estado: EstadoRenglonCorte,
  cantidad: number,
  monto: number,
): void {
  conteo.total += cantidad;
  conteo.porEstado[estado] += cantidad;
  if (!SIN_COBRAR.includes(estado)) {
    conteo.montoVencido = aCentavos(conteo.montoVencido + monto);
  }
}

function nombreCliente(c: { nombre: string; apellidos: string | null }) {
  return [c.nombre, c.apellidos].filter(Boolean).join(' ').trim();
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}
