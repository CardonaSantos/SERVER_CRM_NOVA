import { dayjs } from 'src/Utils/dayjs.config';

import { TZ } from 'src/Utils/tzgt';

import {
  XlsxCellValue,
  XlsxDocument,
  XlsxTable,
} from '../../domain/ports/xlsx-writer.port';

import type {
  CobranzaReporteCobradorRow,
  CobranzaReporteData,
  CobranzaReporteParticipacion,
} from '../../domain/read-models/cobranza-reporte/cobranza-reporte-data';

import type { FacturaReporteRow } from '../../domain/read-models/facturacion-reporte/factura-reporte-row';

export class CobranzaReporteXlsxMapper {
  private static readonly EMPTY = '—';

  private static readonly SIN_COBRADOR = 'Sin cobrador';

  static toDocument(data: CobranzaReporteData): XlsxDocument {
    return {
      filename: this.buildFilename(data),

      timezone: TZ,

      sheets: [
        {
          name: '01 Resumen',

          title: 'Cobranza y cuadre de caja',

          tables: [
            this.buildInfoTable(data),

            this.buildFiltrosTable(data),

            this.buildIndicadoresTable(data),

            this.buildCoberturaTable(data),

            this.buildParticipacionTable(
              'Cobrado por método de pago',
              'Método',
              data.resumen.porMetodo,
            ),

            this.buildParticipacionTable(
              'Cobrado por origen',
              'Origen',
              data.resumen.porOrigen,
            ),

            this.buildCobradoresTable(data.cobradores),
          ],
        },

        {
          name: '02 Cuadre diario',

          title: 'Cuadre por día y cobrador',

          tables: [this.buildCuadreTable(data)],
        },

        {
          name: '03 Pagos',

          title: 'Pagos registrados en el rango',

          tables: [this.buildPagosTable(data)],
        },

        {
          name: '04 Facturas',

          title: 'Facturas de los pagos del rango',

          tables: [this.buildFacturasTable(data)],
        },
      ],
    };
  }

  // 01 - RESUMEN

  private static buildInfoTable(data: CobranzaReporteData): XlsxTable {
    return {
      title: 'Información del reporte',

      headers: ['Concepto', 'Valor'],

      widths: [38, 45],

      rows: [
        ['Generado', this.formatDateTime(data.metadata.generadoEn)],

        ['Pagos desde', this.formatDate(data.metadata.fechaPagoDesdeInclusivo)],

        [
          'Pagos hasta',
          this.formatDate(
            dayjs(data.metadata.fechaPagoHastaExclusivo)
              .tz(TZ)
              .subtract(1, 'day')
              .toDate(),
          ),
        ],
      ],
    };
  }

  private static buildFiltrosTable(data: CobranzaReporteData): XlsxTable {
    const { metadata } = data;

    return {
      title: 'Filtros aplicados',

      headers: ['Filtro', 'Valor'],

      rows: [
        ['Métodos de pago', this.formatValues(metadata.metodosPago)],

        ['Orígenes del pago', this.formatValues(metadata.origenesPago)],

        ['Cobradores (ID)', this.formatIds(metadata.cobradorIds)],

        ['Rutas (ID)', this.formatIds(metadata.rutaIds)],

        ['Zonas de facturación (ID)', this.formatIds(metadata.zonaIds)],
      ],
    };
  }

  private static buildIndicadoresTable(data: CobranzaReporteData): XlsxTable {
    const { resumen } = data;

    return {
      title: 'Cobro del rango',

      headers: ['Concepto', 'Pagos', 'Monto'],

      columnFormats: [null, 'integer', 'currency_gtq'],

      rows: [
        ['Total cobrado', resumen.cantidadPagos, resumen.totalCobrado],

        [
          'Sin cobrador (oficina, transferencia o en línea)',
          resumen.pagosSinCobrador,
          resumen.montoSinCobrador,
        ],

        ['Promedio por pago', null, resumen.promedioPorPago],
      ],
    };
  }

  private static buildCoberturaTable(data: CobranzaReporteData): XlsxTable {
    return {
      title: 'Alcance',

      headers: ['Concepto', 'Cantidad'],

      columnFormats: [null, 'integer'],

      rows: [
        ['Clientes que pagaron', data.resumen.clientesDistintos],

        ['Facturas con pago', data.resumen.facturasDistintas],
      ],
    };
  }

  private static buildParticipacionTable(
    title: string,
    encabezado: string,
    filas: CobranzaReporteParticipacion[],
  ): XlsxTable {
    return {
      title,

      headers: [encabezado, 'Pagos', 'Monto', '% del cobrado'],

      columnFormats: [null, 'integer', 'currency_gtq', 'percentage'],

      rows: filas.map((fila) => [
        this.formatLabel(fila.clave),

        fila.pagos,

        fila.monto,

        fila.porcentaje,
      ]),
    };
  }

  private static buildCobradoresTable(
    cobradores: CobranzaReporteCobradorRow[],
  ): XlsxTable {
    return {
      title: 'Cobrado por cobrador',

      headers: [
        'Cobrador',
        'Pagos',
        'Efectivo',
        'Depósito',
        'Tarjeta',
        'PayPal',
        'Otros',
        'Total',
      ],

      columnFormats: [
        null,
        'integer',
        'currency_gtq',
        'currency_gtq',
        'currency_gtq',
        'currency_gtq',
        'currency_gtq',
        'currency_gtq',
      ],

      totals: [null, 'sum', 'sum', 'sum', 'sum', 'sum', 'sum', 'sum'],

      rows: cobradores.map((cobrador) => [
        cobrador.cobradorNombre ?? this.SIN_COBRADOR,

        cobrador.pagos,

        cobrador.efectivo,

        cobrador.deposito,

        cobrador.tarjeta,

        cobrador.paypal,

        cobrador.otros,

        cobrador.total,
      ]),
    };
  }

  // 02 - CUADRE DIARIO

  private static buildCuadreTable(data: CobranzaReporteData): XlsxTable {
    return {
      headers: [
        'Día',
        'Cobrador',
        'Pagos',
        'Efectivo',
        'Depósito',
        'Tarjeta',
        'PayPal',
        'Otros',
        'Total',
      ],

      widths: [14, 32, 10, 16, 16, 16, 16, 16, 18],

      columnFormats: [
        'date',
        null,
        'integer',
        'currency_gtq',
        'currency_gtq',
        'currency_gtq',
        'currency_gtq',
        'currency_gtq',
        'currency_gtq',
      ],

      totals: [null, null, 'sum', 'sum', 'sum', 'sum', 'sum', 'sum', 'sum'],

      rows: data.cuadreDiario.map((fila) => [
        dayjs.tz(fila.dia, TZ).toDate(),

        fila.cobradorNombre ?? this.SIN_COBRADOR,

        fila.pagos,

        fila.efectivo,

        fila.deposito,

        fila.tarjeta,

        fila.paypal,

        fila.otros,

        fila.total,
      ]),
    };
  }

  // 03 - PAGOS

  private static buildPagosTable(data: CobranzaReporteData): XlsxTable {
    return {
      headers: [
        'Pago ID',
        'Fecha y hora',
        'Factura ID',
        'Período factura',
        'Cliente ID',
        'Cliente',
        'Monto',
        'Método',
        'Origen',
        'Cobrador',
        'Ruta',
        'Zona',
        'Número boleta',
        'Código confirmación',
      ],

      widths: [12, 20, 12, 18, 12, 38, 16, 16, 16, 28, 28, 28, 22, 24],

      columnFormats: [
        'integer',
        'datetime',
        'integer',
        null,
        'integer',
        null,
        'currency_gtq',
        null,
        null,
        null,
        null,
        null,
        'text',
        'text',
      ],

      totals: [
        null,
        null,
        null,
        null,
        null,
        null,
        'sum',
        null,
        null,
        null,
        null,
        null,
        null,
        null,
      ],

      rows: data.pagos.map((pago) => [
        pago.pagoId,

        pago.fechaPago,

        pago.facturaInternetId,

        this.formatPeriodo(pago.facturaPeriodo),

        pago.clienteId,

        pago.clienteNombre,

        pago.montoPagado,

        this.formatLabel(pago.metodoPago),

        this.formatLabel(pago.origen),

        pago.cobradorNombre ?? this.SIN_COBRADOR,

        pago.rutaNombre ?? this.EMPTY,

        pago.facturacionZonaNombre ?? this.EMPTY,

        pago.numeroBoleta,

        pago.codigoConfirmacion,
      ]),
    };
  }

  // 04 - FACTURAS

  private static buildFacturasTable(data: CobranzaReporteData): XlsxTable {
    const cobradoPorFactura = new Map<number, number>();

    for (const pago of data.pagos) {
      cobradoPorFactura.set(
        pago.facturaInternetId,

        (cobradoPorFactura.get(pago.facturaInternetId) ?? 0) +
          pago.montoPagado,
      );
    }

    return {
      headers: [
        'Factura ID',
        'Período',
        'Cliente ID',
        'Cliente',
        'Zona',
        'Estado',
        'Fecha esperada de pago',
        'Monto factura',
        'Cobrado en el rango',
        'Saldo pendiente',
        'Creada',
      ],

      widths: [12, 18, 12, 38, 28, 16, 22, 16, 18, 16, 20],

      columnFormats: [
        'integer',
        null,
        'integer',
        null,
        null,
        null,
        'date',
        'currency_gtq',
        'currency_gtq',
        'currency_gtq',
        'datetime',
      ],

      totals: [
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        'sum',
        'sum',
        'sum',
        null,
      ],

      rows: data.facturas.map((factura) => [
        factura.facturaId,

        this.formatPeriodo(factura.periodo),

        factura.clienteId,

        this.resolveCliente(factura),

        factura.facturacionZonaNombre ?? this.EMPTY,

        this.formatLabel(factura.estado),

        factura.fechaPagoEsperada,

        factura.montoFactura,

        Math.round((cobradoPorFactura.get(factura.facturaId) ?? 0) * 100) / 100,

        factura.saldoPendiente,

        factura.creadoEn,
      ]),
    };
  }

  // HELPERS

  private static resolveCliente(factura: FacturaReporteRow): XlsxCellValue {
    return factura.nombreClienteFactura?.trim() || factura.clienteNombreActual;
  }

  private static formatPeriodo(periodo: string): string {
    if (!/^\d{6}$/.test(periodo)) {
      return periodo;
    }

    const texto = dayjs
      .tz(`${periodo.slice(0, 4)}-${periodo.slice(4, 6)}-01`, TZ)
      .format('MMMM YYYY');

    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  private static formatDate(value: Date): string {
    return dayjs(value).tz(TZ).format('DD/MM/YYYY');
  }

  private static formatDateTime(value: Date): string {
    return dayjs(value).tz(TZ).format('DD/MM/YYYY HH:mm');
  }

  private static formatIds(values: number[]): string {
    return values.length === 0 ? 'Todos' : values.join(', ');
  }

  private static formatValues(values: string[]): string {
    return values.length === 0
      ? 'Todos'
      : values.map((valor) => this.formatLabel(valor)).join(', ');
  }

  private static formatLabel(value: string): string {
    const conocidos: Record<string, string> = {
      EN_LINEA: 'En línea',
      DEPOSITO: 'Depósito',
      EFECTIVO: 'Efectivo',
      TARJETA: 'Tarjeta',
      PAYPAL: 'PayPal',
      PENDIENTE: 'Pendiente',
      PAGADA: 'Pagada',
      VENCIDA: 'Vencida',
      ANULADA: 'Anulada',
      PARCIAL: 'Parcial',
      RUTA: 'Ruta',
      OFICINA: 'Oficina',
      TRANSFERENCIA: 'Transferencia',
      OTRO: 'Otro',
    };

    if (conocidos[value]) {
      return conocidos[value];
    }

    const texto = value.replace(/_/g, ' ').toLowerCase();

    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  private static buildFilename(data: CobranzaReporteData): string {
    const desde = dayjs(data.metadata.fechaPagoDesdeInclusivo)
      .tz(TZ)
      .format('YYYY-MM-DD');

    const hasta = dayjs(data.metadata.fechaPagoHastaExclusivo)
      .tz(TZ)
      .subtract(1, 'day')
      .format('YYYY-MM-DD');

    return `cobranza_${desde}_a_${hasta}.xlsx`;
  }
}
