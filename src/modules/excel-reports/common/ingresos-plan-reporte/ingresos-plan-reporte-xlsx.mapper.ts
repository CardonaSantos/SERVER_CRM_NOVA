import { dayjs } from 'src/Utils/dayjs.config';

import { TZ } from 'src/Utils/tzgt';

import { XlsxDocument, XlsxTable } from '../../domain/ports/xlsx-writer.port';

import type {
  IngresosPlanMotivoSinFacturar,
  IngresosPlanReporteData,
} from '../../domain/read-models/ingresos-plan-reporte/ingresos-plan-reporte-data';

const VACIO = '—';

const MOTIVOS: Record<IngresosPlanMotivoSinFacturar, string> = {
  SIN_PLAN: 'Sin plan de internet',
  SIN_ZONA: 'Sin zona de facturación',
  FECHA_DE_DESINSTALACION: 'Tiene fecha de desinstalación',
};

export class IngresosPlanReporteXlsxMapper {
  static toDocument(data: IngresosPlanReporteData): XlsxDocument {
    return {
      filename: this.buildFilename(data),

      timezone: TZ,

      sheets: [
        {
          name: '01 Resumen',

          title: 'Ingresos por plan de internet',

          tables: [
            this.buildInfoTable(data),

            this.buildFiltrosTable(data),

            this.buildClientesTable(data),

            this.buildEsperadoTable(data),

            this.buildFacturacionTable(data),
          ],
        },

        {
          name: '02 Planes',

          title: 'Cartera e ingresos de cada plan',

          tables: [this.buildPlanesTable(data)],
        },

        {
          name: '03 Plan por mes',

          title: 'Facturado y cobrado por plan y mes',

          tables: [this.buildPorPeriodoTable(data)],
        },

        {
          name: '04 Activos sin facturar',

          title: 'Clientes activos a los que no se les genera factura',

          tables: [this.buildSinFacturarTable(data)],
        },
      ],
    };
  }

  // 01 - RESUMEN

  private static buildInfoTable(data: IngresosPlanReporteData): XlsxTable {
    const { periodos } = data.metadata;

    return {
      title: 'Información del reporte',

      headers: ['Concepto', 'Valor'],

      widths: [44, 60],

      rows: [
        ['Generado', this.formatDateTime(data.metadata.generadoEn)],

        [
          'Meses facturados',
          periodos.length === 1
            ? this.formatPeriodo(periodos[0])
            : `${this.formatPeriodo(periodos[0])} a ${this.formatPeriodo(periodos[periodos.length - 1])}`,
        ],

        [
          'Nota: la cartera es una foto de hoy',
          'Clientes activos o suspendidos y su plan actual',
        ],

        [
          'Nota: el plan de cada factura',
          'La factura no guarda su plan: se asigna el que el cliente tiene hoy',
        ],
      ],
    };
  }

  private static buildFiltrosTable(data: IngresosPlanReporteData): XlsxTable {
    return {
      title: 'Filtros aplicados',

      headers: ['Filtro', 'Valor'],

      rows: [
        ['Planes (ID)', this.formatIds(data.metadata.planIds)],

        ['Zonas de facturación (ID)', this.formatIds(data.metadata.zonaIds)],
      ],
    };
  }

  private static buildClientesTable(data: IngresosPlanReporteData): XlsxTable {
    const { resumen } = data;

    return {
      title: 'Clientes',

      headers: ['Concepto', 'Cantidad'],

      columnFormats: [null, 'integer'],

      rows: [
        ['Clientes facturables (activos con plan y zona)', resumen.clientesFacturables],

        ['Clientes suspendidos', resumen.clientesSuspendidos],

        ['Activos a los que no se les factura', resumen.activosSinFacturar],
      ],
    };
  }

  private static buildEsperadoTable(data: IngresosPlanReporteData): XlsxTable {
    const { resumen } = data;

    return {
      title: 'Ingreso mensual esperado (cartera de hoy)',

      headers: ['Concepto', 'Monto'],

      columnFormats: [null, 'currency_gtq'],

      rows: [
        ['Ingreso mensual esperado', resumen.ingresoMensualEsperado],

        ['Ingreso promedio por cliente', resumen.ingresoPromedioPorCliente],

        [
          'Ingreso que dejan de generar los suspendidos',
          resumen.ingresoDetenidoPorSuspension,
        ],
      ],
    };
  }

  private static buildFacturacionTable(data: IngresosPlanReporteData): XlsxTable {
    const { resumen } = data;

    return {
      title: 'Facturado y cobrado en los meses pedidos (sin facturas anuladas)',

      headers: ['Concepto', 'Monto'],

      columnFormats: [null, 'currency_gtq'],

      rows: [
        ['Facturado', resumen.facturado],

        ['Cobrado', resumen.cobrado],

        ['Saldo pendiente', resumen.pendiente],
      ],
    };
  }

  // 02 - PLANES

  private static buildPlanesTable(data: IngresosPlanReporteData): XlsxTable {
    return {
      headers: [
        'Plan',
        'Velocidad',
        'Precio mensual',
        'Estado del plan',
        'Clientes facturables',
        'Suspendidos',
        'Ingreso mensual esperado',
        '% del ingreso',
        'Facturas',
        'Facturado',
        'Cobrado',
        'Pendiente',
        '% cobrado',
      ],

      widths: [28, 14, 14, 14, 12, 12, 16, 10, 10, 16, 16, 16, 10],

      columnFormats: [
        null,
        null,
        'currency_gtq',
        null,
        'integer',
        'integer',
        'currency_gtq',
        'percentage',
        'integer',
        'currency_gtq',
        'currency_gtq',
        'currency_gtq',
        'percentage',
      ],

      totals: [
        null,
        null,
        null,
        null,
        'sum',
        'sum',
        'sum',
        null,
        'sum',
        'sum',
        'sum',
        'sum',
        null,
      ],

      rows: data.planes.map((plan) => [
        plan.plan,

        plan.velocidad ?? VACIO,

        plan.precio,

        this.etiqueta(plan.estadoPlan),

        plan.clientesFacturables,

        plan.clientesSuspendidos,

        plan.ingresoMensualEsperado,

        plan.porcentajeDelIngreso,

        plan.facturas,

        plan.facturado,

        plan.cobrado,

        plan.pendiente,

        plan.porcentajeCobrado,
      ]),
    };
  }

  // 03 - PLAN POR MES

  private static buildPorPeriodoTable(data: IngresosPlanReporteData): XlsxTable {
    return {
      headers: [
        'Mes',
        'Plan',
        'Facturas',
        'Facturado',
        'Cobrado',
        'Pendiente',
        '% cobrado',
      ],

      widths: [12, 28, 10, 16, 16, 16, 10],

      columnFormats: [
        null,
        null,
        'integer',
        'currency_gtq',
        'currency_gtq',
        'currency_gtq',
        'percentage',
      ],

      totals: [null, null, 'sum', 'sum', 'sum', 'sum', null],

      rows: data.porPeriodo.map((fila) => [
        this.formatPeriodo(fila.periodo),

        fila.plan,

        fila.facturas,

        fila.facturado,

        fila.cobrado,

        fila.pendiente,

        fila.porcentajeCobrado,
      ]),
    };
  }

  // 04 - SIN FACTURAR

  private static buildSinFacturarTable(data: IngresosPlanReporteData): XlsxTable {
    return {
      headers: ['ID cliente', 'Cliente', 'Zona', 'Plan', 'Por qué no se factura'],

      widths: [12, 34, 20, 24, 32],

      columnFormats: ['integer', null, null, null, null],

      rows: data.sinFacturar.map((fila) => [
        fila.clienteId,

        fila.nombre,

        fila.zona ?? VACIO,

        fila.plan ?? VACIO,

        MOTIVOS[fila.motivo],
      ]),
    };
  }

  // HELPERS

  private static buildFilename(data: IngresosPlanReporteData): string {
    const { periodos } = data.metadata;

    const primero = periodos[0];

    const ultimo = periodos[periodos.length - 1];

    return primero === ultimo
      ? `ingresos-por-plan_${primero}.xlsx`
      : `ingresos-por-plan_${primero}_a_${ultimo}.xlsx`;
  }

  /** `202611` → `11/2026`. */
  private static formatPeriodo(periodo: string): string {
    return `${periodo.slice(4)}/${periodo.slice(0, 4)}`;
  }

  /** `ACTIVO` → `Activo`. */
  private static etiqueta(valor: string): string {
    const texto = valor.replace(/_/g, ' ').toLowerCase();

    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  private static formatDateTime(value: Date): string {
    return dayjs(value).tz(TZ).format('DD/MM/YYYY HH:mm');
  }

  private static formatIds(values: number[]): string {
    return values.length === 0 ? 'Todos' : values.join(', ');
  }
}
