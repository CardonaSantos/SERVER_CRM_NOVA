import { telefonoPrincipal } from 'src/common/hexagonal/telefonos-cliente';
import { CONTACTOS_TELEFONO } from 'src/prisma/contactos-telefono.select';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  aDesplazamiento,
  crearResultadoPaginado,
  Paginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  ESTADOS_CON_DEUDA,
  EstadoFactura,
} from '../../domain/enums/estado-factura.enum';
import { MetodoPago } from '../../domain/enums/metodo-pago.enum';
import { redondear, sumar } from '../../domain/policies/dinero.policy';
import { FacturaQueryPort } from '../../domain/ports/factura-query.port';
import {
  FacturaDeReporte,
  FacturaDetalle,
  FacturaEdicion,
  FacturaEliminadaItem,
  FacturaFiltros,
  FacturaImpresion,
  FacturaListItem,
  ResumenFacturas,
} from '../../domain/read-models/factura.read-model';
import { FacturaPrismaMapper } from './factura-prisma.mapper';
import { rangoDiasNegocio } from 'src/common/reloj/fecha-negocio';

const USUARIO = { select: { id: true, nombre: true, rol: true } } as const;

const PAGO = {
  id: true,
  montoPagado: true,
  metodoPago: true,
  numeroBoleta: true,
  fechaPago: true,
  creadoEn: true,
} satisfies Prisma.PagoFacturaInternetSelect;

const CON_DEUDA = ESTADOS_CON_DEUDA.map((e) => FacturaPrismaMapper.estado(e));

const estado = (valor: string) => valor as EstadoFactura;
const metodo = (valor: string) => valor as MetodoPago;

@Injectable()
export class FacturaPrismaQuery implements FacturaQueryPort {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(
    filtros: FacturaFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<FacturaListItem>> {
    const where = this.construirWhere(filtros);

    const [records, total] = await this.prisma.$transaction([
      this.prisma.facturaInternet.findMany({
        where,
        orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
        ...aDesplazamiento(paginacion),
        select: {
          id: true,
          estadoFacturaInternet: true,
          montoPago: true,
          saldoPendiente: true,
          creadoEn: true,
          fechaPagoEsperada: true,
          facturacionZonaId: true,
          cliente: {
            select: {
              id: true,
              nombre: true,
              apellidos: true,
              telefono: true,
              contactos: CONTACTOS_TELEFONO,
              municipioId: true,
              departamentoId: true,
              sector: { select: { id: true, nombre: true } },
              IP: { select: { direccionIp: true } },
            },
          },
          pagos: { select: { cobrador: { select: { nombre: true } } } },
        },
      }),
      this.prisma.facturaInternet.count({ where }),
    ]);

    const items = records.map((r) => ({
      id: r.id,
      estado: estado(r.estadoFacturaInternet),
      cliente: {
        id: r.cliente.id,
        nombre: `${r.cliente.nombre} ${r.cliente.apellidos ?? ''}`.trim(),
        telefono: telefonoPrincipal(r.cliente.telefono, r.cliente.contactos),
      },
      direccionIp: r.cliente.IP?.direccionIp ?? null,
      sector: r.cliente.sector,
      municipioId: r.cliente.municipioId,
      departamentoId: r.cliente.departamentoId,
      facturacionZonaId: r.facturacionZonaId,
      montoPago: r.montoPago ?? 0,
      saldoPendiente: r.saldoPendiente ?? 0,
      creadoEn: r.creadoEn,
      fechaPagoEsperada: r.fechaPagoEsperada,
      cobradores: [
        ...new Set(
          r.pagos.flatMap((p) => (p.cobrador ? [p.cobrador.nombre] : [])),
        ),
      ],
    }));

    return crearResultadoPaginado(items, total, paginacion);
  }

  contar(filtros: FacturaFiltros): Promise<number> {
    return this.prisma.facturaInternet.count({
      where: this.construirWhere(filtros),
    });
  }

  async findReporte(filtros: FacturaFiltros): Promise<FacturaDeReporte[]> {
    const records = await this.prisma.facturaInternet.findMany({
      where: this.construirWhere(filtros),
      orderBy: [{ creadoEn: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        estadoFacturaInternet: true,
        periodo: true,
        montoPago: true,
        saldoPendiente: true,
        fechaPagoEsperada: true,
        cliente: {
          select: {
            nombre: true,
            apellidos: true,
            telefono: true,
            contactos: CONTACTOS_TELEFONO,
            sector: { select: { nombre: true } },
          },
        },
        pagos: {
          select: { ...PAGO, cobradorId: true, cobrador: USUARIO },
          orderBy: { fechaPago: 'asc' },
        },
      },
    });
    const rango = rangoDiasNegocio(filtros.pagoDesde, filtros.pagoHasta);

    return records.map((r) => ({
      id: r.id,
      estado: estado(r.estadoFacturaInternet),
      periodo: r.periodo,
      cliente: {
        nombre: `${r.cliente.nombre} ${r.cliente.apellidos ?? ''}`.trim(),
        telefono: telefonoPrincipal(r.cliente.telefono, r.cliente.contactos),
        sector: r.cliente.sector?.nombre ?? null,
      },
      montoPago: r.montoPago ?? 0,
      pagado: sumar(r.pagos.map((p) => p.montoPagado)),
      saldoPendiente: r.saldoPendiente ?? 0,
      fechaPagoEsperada: r.fechaPagoEsperada,
      pagos: r.pagos
        .filter(
          (p) =>
            (!filtros.cobradorId || p.cobradorId === filtros.cobradorId) &&
            (!rango.gte || p.fechaPago >= rango.gte) &&
            (!rango.lt || p.fechaPago < rango.lt),
        )
        .map((p) => ({
          fechaPago: p.fechaPago,
          montoPagado: p.montoPagado,
          metodoPago: metodo(p.metodoPago),
          numeroBoleta: p.numeroBoleta,
          cobrador: p.cobrador?.nombre ?? null,
        })),
    }));
  }

  async resumir(filtros: FacturaFiltros): Promise<ResumenFacturas> {
    const base = this.construirWhere({ ...filtros, estado: undefined });
    const contar = (condicion: Prisma.FacturaInternetWhereInput) =>
      this.prisma.facturaInternet.count({ where: { AND: [base, condicion] } });

    const conDeuda: Prisma.FacturaInternetWhereInput = {
      AND: [base, { estadoFacturaInternet: { in: CON_DEUDA } }],
    };
    const vigentes: Prisma.FacturaInternetWhereInput = {
      AND: [base, { estadoFacturaInternet: { in: ['PAGADA', ...CON_DEUDA] } }],
    };

    const [cobradas, porCobrar, facturado, pendiente, cobrado] =
      await this.prisma.$transaction([
        contar({ estadoFacturaInternet: 'PAGADA' }),
        contar({ estadoFacturaInternet: { in: CON_DEUDA } }),
        this.prisma.facturaInternet.aggregate({
          where: vigentes,
          _sum: { montoPago: true },
        }),
        this.prisma.facturaInternet.aggregate({
          where: conDeuda,
          _sum: { saldoPendiente: true },
        }),
        this.prisma.pagoFacturaInternet.aggregate({
          where: { facturaInternet: vigentes },
          _sum: { montoPagado: true },
        }),
      ]);

    const pago = this.construirPago(filtros);
    const filtrados =
      pago &&
      (await this.prisma.pagoFacturaInternet.aggregate({
        where: { ...pago, facturaInternet: base },
        _count: { _all: true },
        _sum: { montoPagado: true },
      }));

    return {
      pagosFiltrados: filtrados
        ? {
            cantidad: filtrados._count._all,
            monto: redondear(filtrados._sum.montoPagado ?? 0),
          }
        : null,
      facturadas: cobradas + porCobrar,
      cobradas,
      porCobrar,
      montoFacturado: redondear(facturado._sum.montoPago ?? 0),
      montoCobrado: redondear(cobrado._sum.montoPagado ?? 0),
      montoPorCobrar: redondear(pendiente._sum.saldoPendiente ?? 0),
    };
  }

  async findDetalle(id: number): Promise<FacturaDetalle | null> {
    const r = await this.prisma.facturaInternet.findUnique({
      where: { id },
      select: {
        id: true,
        estadoFacturaInternet: true,
        periodo: true,
        montoPago: true,
        saldoPendiente: true,
        detalleFactura: true,
        creadoEn: true,
        fechaPagoEsperada: true,
        fechaPagada: true,
        creador: USUARIO,
        cliente: {
          select: {
            id: true,
            nombre: true,
            apellidos: true,
            telefono: true,
            contactos: CONTACTOS_TELEFONO,
            direccion: true,
            dpi: true,
            estadoCliente: true,
            servicioInternet: {
              select: {
                id: true,
                nombre: true,
                velocidad: true,
                precio: true,
              },
            },
            facturacionZona: { select: { id: true, nombre: true } },
          },
        },
        pagos: {
          select: { ...PAGO, cobrador: USUARIO },
          orderBy: { fechaPago: 'asc' },
        },
        RecordatorioPago: {
          select: { id: true, creadoEn: true, tipo: true },
          orderBy: { creadoEn: 'asc' },
        },
      },
    });
    if (!r) return null;

    const pendientes = await this.prisma.facturaInternet.findMany({
      where: {
        clienteId: r.cliente.id,
        id: { not: r.id },
        estadoFacturaInternet: { in: CON_DEUDA },
      },
      select: {
        id: true,
        estadoFacturaInternet: true,
        montoPago: true,
        saldoPendiente: true,
        fechaPagoEsperada: true,
      },
      orderBy: { creadoEn: 'desc' },
    });

    return {
      id: r.id,
      estado: estado(r.estadoFacturaInternet),
      periodo: r.periodo,
      montoPago: r.montoPago ?? 0,
      saldoPendiente: r.saldoPendiente ?? 0,
      detalleFactura: r.detalleFactura,
      creadoEn: r.creadoEn,
      fechaPagoEsperada: r.fechaPagoEsperada,
      fechaPagada: r.fechaPagada,
      creador: r.creador,
      cliente: {
        ...r.cliente,
        telefono: telefonoPrincipal(r.cliente.telefono, r.cliente.contactos),
      },
      pagos: r.pagos.map((p) => ({ ...p, metodoPago: metodo(p.metodoPago) })),
      recordatorios: r.RecordatorioPago.map((aviso) => ({
        id: aviso.id,
        fechaEnvio: aviso.creadoEn,
        medioEnvio: aviso.tipo,
      })),
      facturasPendientes: pendientes.map((f) => ({
        id: f.id,
        estado: estado(f.estadoFacturaInternet),
        montoPago: f.montoPago ?? 0,
        saldoPendiente: f.saldoPendiente ?? 0,
        fechaPagoEsperada: f.fechaPagoEsperada,
      })),
    };
  }

  async findImpresion(id: number): Promise<FacturaImpresion | null> {
    const r = await this.prisma.facturaInternet.findUnique({
      where: { id },
      select: {
        id: true,
        estadoFacturaInternet: true,
        periodo: true,
        montoPago: true,
        detalleFactura: true,
        creadoEn: true,
        fechaPagoEsperada: true,
        cliente: {
          select: { id: true, nombre: true, apellidos: true, dpi: true },
        },
        empresa: {
          select: {
            nombre: true,
            direccion: true,
            correo: true,
            pbx: true,
            sitioWeb: true,
            telefono: true,
            nit: true,
          },
        },
        pagos: { select: PAGO, orderBy: { fechaPago: 'asc' } },
      },
    });
    if (!r) return null;

    const monto = r.montoPago ?? 0;

    return {
      id: r.id,
      estado: estado(r.estadoFacturaInternet),
      periodo: r.periodo,
      montoPago: monto,
      saldoPendiente: redondear(
        monto - sumar(r.pagos.map((p) => p.montoPagado)),
      ),
      detalleFactura: r.detalleFactura,
      creadoEn: r.creadoEn,
      fechaPagoEsperada: r.fechaPagoEsperada,
      cliente: r.cliente,
      empresa: r.empresa,
      pagos: r.pagos.map((p) => ({ ...p, metodoPago: metodo(p.metodoPago) })),
    };
  }

  async findEdicion(id: number): Promise<FacturaEdicion | null> {
    const r = await this.prisma.facturaInternet.findUnique({
      where: { id },
      select: {
        id: true,
        estadoFacturaInternet: true,
        montoPago: true,
        saldoPendiente: true,
        detalleFactura: true,
        creadoEn: true,
        actualizadoEn: true,
        fechaPagoEsperada: true,
        fechaPagada: true,
        pagos: { select: { montoPagado: true } },
        cliente: {
          select: {
            id: true,
            nombre: true,
            apellidos: true,
            estadoCliente: true,
          },
        },
      },
    });
    if (!r) return null;

    return {
      id: r.id,
      estado: estado(r.estadoFacturaInternet),
      montoPago: r.montoPago ?? 0,
      saldoPendiente: r.saldoPendiente ?? 0,
      totalPagado: sumar(r.pagos.map((p) => p.montoPagado)),
      detalleFactura: r.detalleFactura,
      creadoEn: r.creadoEn,
      actualizadoEn: r.actualizadoEn,
      fechaPagoEsperada: r.fechaPagoEsperada,
      fechaPagada: r.fechaPagada,
      cliente: r.cliente,
    };
  }

  async findEliminadas(
    search: string | undefined,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<FacturaEliminadaItem>> {
    const where: Prisma.FacturaEliminadaWhereInput = search
      ? {
          OR: [
            { motivo: { contains: search, mode: 'insensitive' } },
            { periodo: { contains: search } },
          ],
        }
      : {};

    const [records, total] = await this.prisma.$transaction([
      this.prisma.facturaEliminada.findMany({
        where,
        orderBy: [{ fechaEliminacion: 'desc' }, { id: 'desc' }],
        ...aDesplazamiento(paginacion),
        include: { usuario: USUARIO },
      }),
      this.prisma.facturaEliminada.count({ where }),
    ]);

    // La bitácora guarda solo el id del cliente: los nombres se buscan aparte.
    const clientes = await this.prisma.clienteInternet.findMany({
      where: { id: { in: [...new Set(records.map((r) => r.clienteId))] } },
      select: { id: true, nombre: true, apellidos: true },
    });
    const nombres = new Map(
      clientes.map((c) => [c.id, `${c.nombre} ${c.apellidos ?? ''}`.trim()]),
    );

    const items = records.map((r) => ({
      id: r.id,
      facturaId: r.facturaOriginalId ?? r.facturaInternetId,
      clienteId: r.clienteId,
      cliente: nombres.has(r.clienteId)
        ? { id: r.clienteId, nombre: nombres.get(r.clienteId)! }
        : null,
      periodo: r.periodo,
      montoPago: r.montoPago,
      fechaPagoEsperada: r.fechaPagoEsperada,
      fechaEliminacion: r.fechaEliminacion,
      motivo: r.motivo,
      usuario: r.usuario,
    }));

    return crearResultadoPaginado(items, total, paginacion);
  }

  private construirWhere(
    filtros: FacturaFiltros,
  ): Prisma.FacturaInternetWhereInput {
    const pago = this.construirPago(filtros);
    const palabras = filtros.search?.split(/\s+/).filter(Boolean) ?? [];
    const contiene = (texto: string) => ({
      contains: texto,
      mode: 'insensitive' as const,
    });

    return {
      facturacionZonaId: filtros.zonaId,
      // La factura guarda el periodo como `YYYYMM`.
      periodo: filtros.mes?.replace('-', ''),
      estadoFacturaInternet: filtros.estado
        ? FacturaPrismaMapper.estado(filtros.estado)
        : undefined,
      cliente: {
        municipioId: filtros.municipioId,
        departamentoId: filtros.departamentoId,
        sectorId: filtros.sectorId,
      },
      pagos: pago && { some: pago },
      AND: palabras.map((palabra) => ({
        OR: [
          {
            cliente: {
              OR: [
                { nombre: contiene(palabra) },
                { apellidos: contiene(palabra) },
                { telefono: contiene(palabra) },
                { contactos: { some: { telefono: contiene(palabra) } } },
                { direccion: contiene(palabra) },
                { IP: { direccionIp: contiene(palabra) } },
                { sector: { nombre: contiene(palabra) } },
              ],
            },
          },
          { pagos: { some: { numeroBoleta: contiene(palabra) } } },
        ],
      })),
    };
  }

  /** Lo que debe cumplir un pago; `undefined` si no se filtra por pagos. */
  private construirPago(
    filtros: FacturaFiltros,
  ): Prisma.PagoFacturaInternetWhereInput | undefined {
    const { cobradorId, pagoDesde, pagoHasta } = filtros;
    if (!cobradorId && !pagoDesde && !pagoHasta) return undefined;

    return {
      cobradorId,
      fechaPago:
        pagoDesde || pagoHasta
          ? rangoDiasNegocio(pagoDesde, pagoHasta)
          : undefined,
    };
  }
}
