import { dayjs } from 'src/Utils/dayjs.config';

import { TZ } from 'src/Utils/tzgt';

import { fechaNegocioDe } from 'src/common/reloj/fecha-negocio';

import type {
  MorosidadCasoRow,
  MorosidadClienteInfo,
  MorosidadClienteRow,
  MorosidadFacturaDetalleRow,
  MorosidadFacturaRow,
  MorosidadReporteData,
  MorosidadReporteMetadata,
  MorosidadReporteResumen,
  MorosidadTramoRow,
  MorosidadZonaInfo,
  MorosidadZonaRow,
} from '../../../domain/read-models/morosidad-reporte/morosidad-reporte-data';

import { FacturacionReporteMoneyHelper as Money } from '../facturacion-reporte/facturacion-reporte-money.helper';

export interface MorosidadReporteBuilderInput {
  metadata: MorosidadReporteMetadata;

  facturas: MorosidadFacturaRow[];

  clientes: MorosidadClienteInfo[];

  casos: MorosidadCasoRow[];

  zonas: MorosidadZonaInfo[];
}

const TRAMOS = [
  { etiqueta: '1–30 días', hasta: 30 },
  { etiqueta: '31–60 días', hasta: 60 },
  { etiqueta: '61–90 días', hasta: 90 },
  { etiqueta: '91–180 días', hasta: 180 },
  { etiqueta: 'Más de 180 días', hasta: Number.POSITIVE_INFINITY },
] as const;

const SIN_ZONA = 'Sin zona';

const ESTADOS_CASO_PREVIOS_AL_CORTE = ['ABIERTO', 'EN_COLA'];

export class MorosidadReporteDataBuilder {
  static build(input: MorosidadReporteBuilderInput): MorosidadReporteData {
    const { metadata } = input;

    const infoPorCliente = new Map(
      input.clientes.map((cliente) => [cliente.clienteId, cliente]),
    );

    const casoPorCliente = new Map<number, MorosidadCasoRow>();

    // Los casos vienen del más antiguo al más nuevo: gana el más reciente.
    for (const caso of input.casos) {
      casoPorCliente.set(caso.clienteId, caso);
    }

    const hoy = fechaNegocioDe(metadata.fechaCorte);

    const clientes = this.buildClientes(
      input.facturas,
      infoPorCliente,
      casoPorCliente,
      metadata,
    ).filter((cliente) => cliente.diasAtraso >= metadata.diasAtrasoMinimo);

    const incluidos = new Set(clientes.map((cliente) => cliente.clienteId));

    const facturas = this.buildFacturas(
      input.facturas.filter((factura) => incluidos.has(factura.clienteId)),
      infoPorCliente,
      metadata.fechaCorte,
    );

    return {
      metadata,

      resumen: this.buildResumen(clientes, facturas, hoy),

      tramos: this.buildTramos(clientes),

      zonas: this.buildZonas(clientes, input.zonas, hoy),

      clientes,

      facturas,

      casos: input.casos,
    };
  }

  static diasDeAtraso(fechaPagoEsperada: Date, fechaCorte: Date): number {
    const esperada = dayjs(fechaPagoEsperada).tz(TZ).startOf('day');

    const corte = dayjs(fechaCorte).tz(TZ).startOf('day');

    return Math.max(0, corte.diff(esperada, 'day'));
  }

  static tramoDe(dias: number): string {
    return (TRAMOS.find((tramo) => dias <= tramo.hasta) ?? TRAMOS[4]).etiqueta;
  }

  // =====================================================
  // CLIENTES
  // =====================================================

  private static buildClientes(
    facturas: MorosidadFacturaRow[],
    infoPorCliente: Map<number, MorosidadClienteInfo>,
    casoPorCliente: Map<number, MorosidadCasoRow>,
    metadata: MorosidadReporteMetadata,
  ): MorosidadClienteRow[] {
    const porCliente = new Map<number, MorosidadFacturaRow[]>();

    for (const factura of facturas) {
      const lista = porCliente.get(factura.clienteId) ?? [];

      lista.push(factura);

      porCliente.set(factura.clienteId, lista);
    }

    const rows: MorosidadClienteRow[] = [];

    for (const [clienteId, lista] of porCliente) {
      const info = infoPorCliente.get(clienteId);

      if (!info) {
        continue;
      }

      const masAntigua = lista.reduce((a, b) =>
        b.fechaPagoEsperada < a.fechaPagoEsperada ? b : a,
      );

      const diasAtraso = this.diasDeAtraso(
        masAntigua.fechaPagoEsperada,
        metadata.fechaCorte,
      );

      rows.push({
        clienteId,

        nombre: info.nombre,

        telefono: info.telefono,

        direccion: info.direccion,

        zonaId: info.zonaId,

        zona: info.zona,

        sector: info.sector,

        plan: info.plan,

        precioPlan: info.precioPlan,

        estadoCliente: info.estadoCliente,

        estadoCobranza: info.estadoCobranza,

        excluidoDelCorte: info.excluidoDelCorte,

        facturasVencidas: lista.length,

        saldoVencido: Money.sum(lista.map((f) => f.saldoPendiente)),

        periodoMasAntiguo: masAntigua.periodo,

        diasAtraso,

        tramo: this.tramoDe(diasAtraso),

        ultimoPago: info.ultimoPago,

        caso: casoPorCliente.get(clienteId) ?? null,
      });
    }

    return rows.sort(
      (a, b) =>
        b.diasAtraso - a.diasAtraso ||
        b.saldoVencido - a.saldoVencido ||
        a.nombre.localeCompare(b.nombre, 'es'),
    );
  }

  private static buildFacturas(
    facturas: MorosidadFacturaRow[],
    infoPorCliente: Map<number, MorosidadClienteInfo>,
    fechaCorte: Date,
  ): MorosidadFacturaDetalleRow[] {
    return facturas
      .map((factura) => {
        const info = infoPorCliente.get(factura.clienteId);

        return {
          facturaId: factura.facturaId,

          clienteId: factura.clienteId,

          clienteNombre: info?.nombre ?? `Cliente ${factura.clienteId}`,

          zona: info?.zona ?? null,

          periodo: factura.periodo,

          fechaPagoEsperada: factura.fechaPagoEsperada,

          diasAtraso: this.diasDeAtraso(factura.fechaPagoEsperada, fechaCorte),

          estadoFactura: factura.estadoFactura,

          montoFactura: factura.montoFactura,

          saldoPendiente: factura.saldoPendiente,
        };
      })
      .sort(
        (a, b) =>
          b.diasAtraso - a.diasAtraso ||
          a.clienteNombre.localeCompare(b.clienteNombre, 'es'),
      );
  }

  // =====================================================
  // RESUMEN
  // =====================================================

  private static buildResumen(
    clientes: MorosidadClienteRow[],
    facturas: MorosidadFacturaDetalleRow[],
    hoy: string,
  ): MorosidadReporteResumen {
    const saldo = Money.sum(clientes.map((c) => c.saldoVencido));

    return {
      clientesMorosos: clientes.length,

      facturasVencidas: facturas.length,

      saldoVencido: saldo,

      saldoPromedioPorCliente: Money.average(
        Money.toCents(saldo),
        clientes.length,
      ),

      ingresoMensualEnRiesgo: Money.sum(clientes.map((c) => c.precioPlan ?? 0)),

      clientesSuspendidos: clientes.filter(
        (c) => c.estadoCliente === 'SUSPENDIDO',
      ).length,

      clientesExcluidosDelCorte: clientes.filter((c) => c.excluidoDelCorte)
        .length,

      clientesConCaso: clientes.filter((c) => c.caso !== null).length,

      listosParaCorte: clientes.filter((c) => this.listoParaCorte(c, hoy))
        .length,

      sinAvisoEntregado: clientes.filter(
        (c) => c.caso?.estadoAviso === 'NO_ENTREGABLE',
      ).length,

      nuncaHanPagado: clientes.filter((c) => c.ultimoPago === null).length,
    };
  }

  /** Caso aún sin cortar cuyo día de corte ya llegó y que el corte automático no excluye. */
  static listoParaCorte(cliente: MorosidadClienteRow, hoy: string): boolean {
    const caso = cliente.caso;

    if (!caso || !caso.cortarDesde || cliente.excluidoDelCorte) {
      return false;
    }

    return (
      ESTADOS_CASO_PREVIOS_AL_CORTE.includes(caso.estado) &&
      fechaNegocioDe(caso.cortarDesde) <= hoy
    );
  }

  // =====================================================
  // TRAMOS Y ZONAS
  // =====================================================

  private static buildTramos(
    clientes: MorosidadClienteRow[],
  ): MorosidadTramoRow[] {
    const totalCents = clientes.reduce(
      (total, c) => total + Money.toCents(c.saldoVencido),
      0,
    );

    return TRAMOS.map((tramo) => {
      const delTramo = clientes.filter((c) => c.tramo === tramo.etiqueta);

      const cents = delTramo.reduce(
        (total, c) => total + Money.toCents(c.saldoVencido),
        0,
      );

      return {
        etiqueta: tramo.etiqueta,

        clientes: delTramo.length,

        facturas: delTramo.reduce((total, c) => total + c.facturasVencidas, 0),

        saldo: Money.fromCents(cents),

        // Fracción (0–1): el formato de porcentaje de Excel la multiplica por 100.
        porcentajeSaldo: totalCents > 0 ? cents / totalCents : 0,
      };
    });
  }

  private static buildZonas(
    clientes: MorosidadClienteRow[],
    zonas: MorosidadZonaInfo[],
    hoy: string,
  ): MorosidadZonaRow[] {
    const config = new Map(zonas.map((zona) => [zona.zonaId, zona]));

    const nombres = [...new Set(clientes.map((c) => c.zona ?? SIN_ZONA))];

    return nombres
      .map((nombre) => {
        const delaZona = clientes.filter((c) => (c.zona ?? SIN_ZONA) === nombre);

        const zonaId = delaZona[0].zonaId;

        const zona = zonaId === null ? undefined : config.get(zonaId);

        return {
          zona: nombre,

          modoCorte: zona?.modoCorte ?? '—',

          diasGraciaCorte: zona?.diasGraciaCorte ?? null,

          clientes: delaZona.length,

          facturas: delaZona.reduce((total, c) => total + c.facturasVencidas, 0),

          saldo: Money.sum(delaZona.map((c) => c.saldoVencido)),

          suspendidos: delaZona.filter((c) => c.estadoCliente === 'SUSPENDIDO')
            .length,

          excluidosDelCorte: delaZona.filter((c) => c.excluidoDelCorte).length,

          listosParaCorte: delaZona.filter((c) => this.listoParaCorte(c, hoy))
            .length,
        };
      })
      .sort((a, b) => b.saldo - a.saldo);
  }
}
