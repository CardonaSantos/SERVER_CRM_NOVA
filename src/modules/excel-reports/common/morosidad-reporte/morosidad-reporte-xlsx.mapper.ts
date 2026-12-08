import { dayjs } from 'src/Utils/dayjs.config';

import { TZ } from 'src/Utils/tzgt';

import {
  XlsxDocument,
  XlsxTable,
} from '../../domain/ports/xlsx-writer.port';

import type { MorosidadReporteData } from '../../domain/read-models/morosidad-reporte/morosidad-reporte-data';

const VACIO = '—';

export class MorosidadReporteXlsxMapper {
  static toDocument(data: MorosidadReporteData): XlsxDocument {
    return {
      filename: `morosidad_${dayjs(data.metadata.fechaCorte)
        .tz(TZ)
        .format('YYYY-MM-DD')}.xlsx`,

      timezone: TZ,

      sheets: [
        {
          name: '01 Resumen',

          title: 'Morosidad y corte',

          tables: [
            this.buildInfoTable(data),

            this.buildFiltrosTable(data),

            this.buildIndicadoresTable(data),

            this.buildMontosTable(data),

            this.buildTramosTable(data),

            this.buildZonasTable(data),
          ],
        },

        {
          name: '02 Clientes morosos',

          title: 'Clientes con facturas vencidas (los más atrasados primero)',

          tables: [this.buildClientesTable(data)],
        },

        {
          name: '03 Facturas vencidas',

          title: 'Detalle de facturas vencidas',

          tables: [this.buildFacturasTable(data)],
        },

        {
          name: '04 Casos de corte',

          title: 'Casos de mora en curso',

          tables: [this.buildCasosTable(data)],
        },
      ],
    };
  }

  // 01 - RESUMEN

  private static buildInfoTable(data: MorosidadReporteData): XlsxTable {
    return {
      title: 'Información del reporte',

      headers: ['Concepto', 'Valor'],

      widths: [42, 48],

      rows: [
        ['Generado', this.formatDateTime(data.metadata.generadoEn)],

        [
          'Foto al día',
          `${this.formatDate(data.metadata.fechaCorte)} (vencida = fecha de pago esperada anterior a hoy)`,
        ],
      ],
    };
  }

  private static buildFiltrosTable(data: MorosidadReporteData): XlsxTable {
    const { metadata } = data;

    return {
      title: 'Filtros aplicados',

      headers: ['Filtro', 'Valor'],

      rows: [
        ['Zonas de facturación (ID)', this.formatIds(metadata.zonaIds)],

        ['Sectores (ID)', this.formatIds(metadata.sectorIds)],

        [
          'Estado de cobranza',
          metadata.estadosCobranza.length === 0
            ? 'Todos'
            : metadata.estadosCobranza.join(', '),
        ],

        [
          'Atraso mínimo de la factura más antigua',
          metadata.diasAtrasoMinimo > 0
            ? `${metadata.diasAtrasoMinimo} días`
            : 'Sin mínimo',
        ],
      ],
    };
  }

  private static buildIndicadoresTable(data: MorosidadReporteData): XlsxTable {
    const { resumen } = data;

    return {
      title: 'Clientes',

      headers: ['Concepto', 'Cantidad'],

      columnFormats: [null, 'integer'],

      rows: [
        ['Clientes morosos', resumen.clientesMorosos],

        ['Facturas vencidas', resumen.facturasVencidas],

        ['Con el servicio suspendido', resumen.clientesSuspendidos],

        ['Excluidos del corte automático', resumen.clientesExcluidosDelCorte],

        ['Con caso de mora en curso', resumen.clientesConCaso],

        ['Listos para corte (su día ya llegó)', resumen.listosParaCorte],

        ['Con el aviso sin entregar', resumen.sinAvisoEntregado],

        ['Sin ningún pago registrado', resumen.nuncaHanPagado],
      ],
    };
  }

  private static buildMontosTable(data: MorosidadReporteData): XlsxTable {
    const { resumen } = data;

    return {
      title: 'Montos',

      headers: ['Concepto', 'Monto'],

      columnFormats: [null, 'currency_gtq'],

      rows: [
        ['Saldo vencido', resumen.saldoVencido],

        ['Saldo promedio por cliente', resumen.saldoPromedioPorCliente],

        [
          'Cobro mensual de sus planes (ingreso en riesgo)',
          resumen.ingresoMensualEnRiesgo,
        ],
      ],
    };
  }

  private static buildTramosTable(data: MorosidadReporteData): XlsxTable {
    return {
      title: 'Antigüedad de la deuda (por la factura más antigua de cada cliente)',

      headers: ['Tramo', 'Clientes', 'Facturas', 'Saldo vencido', '% del saldo'],

      columnFormats: [null, 'integer', 'integer', 'currency_gtq', 'percentage'],

      totals: [null, 'sum', 'sum', 'sum', null],

      rows: data.tramos.map((tramo) => [
        tramo.etiqueta,

        tramo.clientes,

        tramo.facturas,

        tramo.saldo,

        tramo.porcentajeSaldo,
      ]),
    };
  }

  private static buildZonasTable(data: MorosidadReporteData): XlsxTable {
    return {
      title: 'Por zona de facturación',

      headers: [
        'Zona',
        'Modo de corte',
        'Días de gracia',
        'Clientes',
        'Facturas',
        'Saldo vencido',
        'Suspendidos',
        'Excluidos del corte',
        'Listos para corte',
      ],

      columnFormats: [
        null,
        null,
        'integer',
        'integer',
        'integer',
        'currency_gtq',
        'integer',
        'integer',
        'integer',
      ],

      totals: [null, null, null, 'sum', 'sum', 'sum', 'sum', 'sum', 'sum'],

      rows: data.zonas.map((zona) => [
        zona.zona,

        this.etiqueta(zona.modoCorte),

        zona.diasGraciaCorte,

        zona.clientes,

        zona.facturas,

        zona.saldo,

        zona.suspendidos,

        zona.excluidosDelCorte,

        zona.listosParaCorte,
      ]),
    };
  }

  // 02 - CLIENTES

  private static buildClientesTable(data: MorosidadReporteData): XlsxTable {
    return {
      headers: [
        'ID',
        'Cliente',
        'Teléfono',
        'Dirección',
        'Zona',
        'Sector',
        'Plan',
        'Estado del servicio',
        'Estado de cobranza',
        'Excluido del corte',
        'Facturas vencidas',
        'Saldo vencido',
        'Factura más antigua',
        'Días de atraso',
        'Tramo',
        'Último pago',
        'Caso de mora',
        'Aviso',
        'Cortar desde',
      ],

      widths: [8, 30, 14, 34, 18, 18, 18, 16, 16, 12, 10, 14, 12, 10, 16, 14, 14, 16, 14],

      columnFormats: [
        'integer',
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        'integer',
        'currency_gtq',
        null,
        'integer',
        null,
        'date',
        null,
        null,
        'date',
      ],

      totals: [
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        'sum',
        'sum',
        null,
        null,
        null,
        null,
        null,
        null,
        null,
      ],

      rows: data.clientes.map((cliente) => [
        cliente.clienteId,

        cliente.nombre,

        cliente.telefono ?? VACIO,

        cliente.direccion ?? VACIO,

        cliente.zona ?? VACIO,

        cliente.sector ?? VACIO,

        cliente.plan ?? VACIO,

        this.etiqueta(cliente.estadoCliente),

        this.etiqueta(cliente.estadoCobranza),

        cliente.excluidoDelCorte ? 'Sí' : 'No',

        cliente.facturasVencidas,

        cliente.saldoVencido,

        this.formatPeriodo(cliente.periodoMasAntiguo),

        cliente.diasAtraso,

        cliente.tramo,

        cliente.ultimoPago,

        cliente.caso ? this.etiqueta(cliente.caso.estado) : 'Sin caso',

        cliente.caso ? this.etiqueta(cliente.caso.estadoAviso) : VACIO,

        cliente.caso?.cortarDesde ?? null,
      ]),
    };
  }

  // 03 - FACTURAS

  private static buildFacturasTable(data: MorosidadReporteData): XlsxTable {
    return {
      headers: [
        'Factura',
        'ID cliente',
        'Cliente',
        'Zona',
        'Periodo',
        'Fecha de pago esperada',
        'Días de atraso',
        'Estado',
        'Monto de la factura',
        'Saldo pendiente',
      ],

      widths: [10, 10, 30, 18, 12, 16, 10, 12, 16, 16],

      columnFormats: [
        'integer',
        'integer',
        null,
        null,
        null,
        'date',
        'integer',
        null,
        'currency_gtq',
        'currency_gtq',
      ],

      totals: [null, null, null, null, null, null, null, null, 'sum', 'sum'],

      rows: data.facturas.map((factura) => [
        factura.facturaId,

        factura.clienteId,

        factura.clienteNombre,

        factura.zona ?? VACIO,

        this.formatPeriodo(factura.periodo),

        factura.fechaPagoEsperada,

        factura.diasAtraso,

        this.etiqueta(factura.estadoFactura),

        factura.montoFactura,

        factura.saldoPendiente,
      ]),
    };
  }

  // 04 - CASOS

  private static buildCasosTable(data: MorosidadReporteData): XlsxTable {
    return {
      headers: [
        'Caso',
        'ID cliente',
        'Cliente',
        'Zona',
        'Estado',
        'Facturas al abrir',
        'Monto al abrir',
        'Aviso',
        'Aviso enviado',
        'Cortar desde',
        'Suspendido el',
        'Abierto el',
      ],

      widths: [8, 10, 30, 18, 14, 10, 14, 16, 16, 14, 16, 16],

      columnFormats: [
        'integer',
        'integer',
        null,
        null,
        null,
        'integer',
        'currency_gtq',
        null,
        'datetime',
        'date',
        'datetime',
        'datetime',
      ],

      rows: data.casos.map((caso) => [
        caso.casoId,

        caso.clienteId,

        caso.clienteNombre,

        caso.zona,

        this.etiqueta(caso.estado),

        caso.facturasVencidasAlAbrir,

        caso.montoVencidoAlAbrir,

        this.etiqueta(caso.estadoAviso),

        caso.avisoEnviadoEn,

        caso.cortarDesde,

        caso.suspendidoEn,

        caso.creadoEn,
      ]),
    };
  }

  // HELPERS

  /** `PAGO_PENDIENTE` → `Pago pendiente`. */
  private static etiqueta(valor: string): string {
    const texto = valor.replace(/_/g, ' ').toLowerCase();

    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  /** `202611` → `11/2026`. */
  private static formatPeriodo(periodo: string): string {
    return /^\d{6}$/.test(periodo)
      ? `${periodo.slice(4)}/${periodo.slice(0, 4)}`
      : periodo;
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
}
