import { dayjs } from 'src/Utils/dayjs.config';

import { TZ } from 'src/Utils/tzgt';

import {
  XlsxCellValue,
  XlsxColumnFormat,
  XlsxDocument,
  XlsxTable,
  XlsxTone,
} from '../../domain/ports/xlsx-writer.port';

import type {
  MatrizPagosCelda,
  MatrizPagosEstadoMes,
  MatrizPagosReporteData,
} from '../../domain/read-models/matriz-pagos-reporte/matriz-pagos-reporte-data';

const VACIO = '—';

const ESTADOS: Record<MatrizPagosEstadoMes, string> = {
  PAGADA: 'Pagada',
  PARCIAL: 'Pago parcial',
  PENDIENTE: 'Pendiente',
  VENCIDA: 'Vencida',
  SIN_FACTURA: VACIO,
};

const TONOS: Record<MatrizPagosEstadoMes, XlsxTone> = {
  PAGADA: 'success',
  PARCIAL: 'warning',
  PENDIENTE: 'warning',
  VENCIDA: 'danger',
  SIN_FACTURA: 'muted',
};

/** Columnas fijas antes de los meses: ID, cliente, teléfonos, zona, sector, plan. */
const BASE_HEADERS = [
  'ID',
  'Cliente',
  'Teléfono',
  'Tel. referencia',
  'Zona',
  'Sector',
  'Plan',
];

const BASE_WIDTHS = [8, 30, 14, 14, 18, 18, 20];

export class MatrizPagosReporteXlsxMapper {
  static toDocument(data: MatrizPagosReporteData): XlsxDocument {
    return {
      filename: this.buildFilename(data),

      timezone: TZ,

      sheets: [
        {
          name: '01 Resumen',

          title: 'Matriz de pagos por cliente y mes',

          tables: [
            this.buildInfoTable(data),

            this.buildFiltrosTable(data),

            this.buildClientesTable(data),

            this.buildMontosTable(data),

            this.buildPorMesTable(data),
          ],
        },

        {
          name: '02 Cobrado por mes',

          title: 'Cobrado de cada cliente en cada mes (rojo = vencida, amarillo = pendiente o parcial, verde = pagada)',

          tables: [this.buildCobradoTable(data)],
        },

        {
          name: '03 Estado por mes',

          title: 'Estado de la factura de cada cliente en cada mes',

          tables: [this.buildEstadoTable(data)],
        },
      ],
    };
  }

  // 01 - RESUMEN

  private static buildInfoTable(data: MatrizPagosReporteData): XlsxTable {
    const { periodos } = data.metadata;

    return {
      title: 'Información del reporte',

      headers: ['Concepto', 'Valor'],

      widths: [40, 60],

      rows: [
        ['Generado', this.formatDateTime(data.metadata.generadoEn)],

        [
          'Meses',
          `${this.formatPeriodo(periodos[0])} a ${this.formatPeriodo(periodos[periodos.length - 1])} (${periodos.length})`,
        ],

        [
          'Qué cuenta',
          'Facturas de internet no anuladas; el cobrado es la suma de los pagos de cada factura',
        ],
      ],
    };
  }

  private static buildFiltrosTable(data: MatrizPagosReporteData): XlsxTable {
    const { metadata } = data;

    return {
      title: 'Filtros aplicados',

      headers: ['Filtro', 'Valor'],

      rows: [
        ['Zonas de facturación (ID)', this.formatIds(metadata.zonaIds)],

        ['Sectores (ID)', this.formatIds(metadata.sectorIds)],

        ['Clientes (ID)', this.formatIds(metadata.clienteIds)],

        [
          'Solo clientes con deuda en estos meses',
          metadata.soloConDeuda ? 'Sí' : 'No',
        ],
      ],
    };
  }

  private static buildClientesTable(data: MatrizPagosReporteData): XlsxTable {
    const { resumen } = data;

    return {
      title: 'Clientes',

      headers: ['Concepto', 'Cantidad'],

      columnFormats: [null, 'integer'],

      rows: [
        ['Clientes en la matriz', resumen.clientes],

        ['Con saldo pendiente', resumen.clientesConDeuda],

        ['Al día en estos meses', resumen.clientesAlDia],
      ],
    };
  }

  private static buildMontosTable(data: MatrizPagosReporteData): XlsxTable {
    const { resumen } = data;

    return {
      title: 'Montos',

      headers: ['Concepto', 'Monto'],

      columnFormats: [null, 'currency_gtq'],

      rows: [
        ['Facturado', resumen.facturado],

        ['Cobrado', resumen.cobrado],

        ['Saldo pendiente', resumen.pendiente],
      ],
    };
  }

  private static buildPorMesTable(data: MatrizPagosReporteData): XlsxTable {
    return {
      title: 'Cada mes',

      headers: [
        'Mes',
        'Facturas',
        'Pagadas',
        'Parciales',
        'Pendientes',
        'Vencidas',
        'Facturado',
        'Cobrado',
        'Pendiente',
        '% cobrado',
      ],

      columnFormats: [
        null,
        'integer',
        'integer',
        'integer',
        'integer',
        'integer',
        'currency_gtq',
        'currency_gtq',
        'currency_gtq',
        'percentage',
      ],

      totals: [null, 'sum', 'sum', 'sum', 'sum', 'sum', 'sum', 'sum', 'sum', null],

      rows: data.porMes.map((mes) => [
        this.formatPeriodo(mes.periodo),

        mes.clientes,

        mes.pagadas,

        mes.parciales,

        mes.pendientes,

        mes.vencidas,

        mes.facturado,

        mes.cobrado,

        mes.pendiente,

        mes.porcentajeCobrado,
      ]),
    };
  }

  // 02 - COBRADO POR MES

  private static buildCobradoTable(data: MatrizPagosReporteData): XlsxTable {
    const meses = data.metadata.periodos.length;

    const formats: Array<XlsxColumnFormat | null> = [
      'integer',
      null,
      null,
      null,
      null,
      null,
      null,
      ...Array<XlsxColumnFormat>(meses).fill('currency_gtq'),
      'currency_gtq',
      'currency_gtq',
      'currency_gtq',
      'integer',
    ];

    const baseVacia = Array<XlsxTone | null>(BASE_HEADERS.length).fill(null);

    return {
      headers: [
        ...BASE_HEADERS,
        ...data.metadata.periodos.map((p) => this.formatPeriodo(p)),
        'Total facturado',
        'Total cobrado',
        'Saldo pendiente',
        'Meses con deuda',
      ],

      widths: [
        ...BASE_WIDTHS,
        ...Array<number>(meses).fill(14),
        16,
        16,
        16,
        10,
      ],

      columnFormats: formats,

      totals: [
        ...Array<'sum' | null>(BASE_HEADERS.length).fill(null),
        ...Array<'sum' | null>(meses).fill('sum'),
        'sum',
        'sum',
        'sum',
        'sum',
      ],

      rows: data.clientes.map((fila) => [
        ...this.baseCells(fila.cliente),

        ...fila.celdas.map((celda) => this.cobradoDe(celda)),

        fila.totalFacturado,

        fila.totalCobrado,

        fila.totalPendiente,

        fila.mesesConDeuda,
      ]),

      tones: data.clientes.map((fila) => [
        ...baseVacia,

        ...fila.celdas.map((celda) => TONOS[celda.estado]),
      ]),
    };
  }

  // 03 - ESTADO POR MES

  private static buildEstadoTable(data: MatrizPagosReporteData): XlsxTable {
    const meses = data.metadata.periodos.length;

    const baseVacia = Array<XlsxTone | null>(BASE_HEADERS.length).fill(null);

    return {
      headers: [
        ...BASE_HEADERS,
        ...data.metadata.periodos.map((p) => this.formatPeriodo(p)),
        'Meses pagados',
        'Meses con deuda',
      ],

      widths: [...BASE_WIDTHS, ...Array<number>(meses).fill(14), 12, 12],

      columnFormats: [
        'integer',
        ...Array<null>(BASE_HEADERS.length - 1).fill(null),
        ...Array<null>(meses).fill(null),
        'integer',
        'integer',
      ],

      rows: data.clientes.map((fila) => [
        ...this.baseCells(fila.cliente),

        ...fila.celdas.map((celda) => ESTADOS[celda.estado]),

        fila.mesesPagados,

        fila.mesesConDeuda,
      ]),

      tones: data.clientes.map((fila) => [
        ...baseVacia,

        ...fila.celdas.map((celda) => TONOS[celda.estado]),
      ]),
    };
  }

  // HELPERS

  private static baseCells(
    cliente: MatrizPagosReporteData['clientes'][number]['cliente'],
  ): XlsxCellValue[] {
    return [
      cliente.clienteId,

      cliente.nombre,

      cliente.telefono ?? VACIO,

      cliente.telefonoReferencia ?? VACIO,

      cliente.zona ?? VACIO,

      cliente.sector ?? VACIO,

      cliente.plan ?? VACIO,
    ];
  }

  /** Sin factura el mes queda vacío (no es lo mismo que cobrar cero). */
  private static cobradoDe(celda: MatrizPagosCelda): number | null {
    return celda.estado === 'SIN_FACTURA' ? null : celda.cobrado;
  }

  private static buildFilename(data: MatrizPagosReporteData): string {
    const { periodos } = data.metadata;

    return `matriz-de-pagos_${periodos[0]}_a_${periodos[periodos.length - 1]}.xlsx`;
  }

  /** `202611` → `11/2026`. */
  private static formatPeriodo(periodo: string): string {
    return `${periodo.slice(4)}/${periodo.slice(0, 4)}`;
  }

  private static formatDateTime(value: Date): string {
    return dayjs(value).tz(TZ).format('DD/MM/YYYY HH:mm');
  }

  private static formatIds(values: number[]): string {
    return values.length === 0 ? 'Todos' : values.join(', ');
  }
}
