import { dayjs } from 'src/Utils/dayjs.config';

import { TZ } from 'src/Utils/tzgt';

import { XlsxDocument, XlsxTable } from '../../domain/ports/xlsx-writer.port';

import type {
  ProductividadReporteData,
  ProductividadRol,
  ProductividadTrabajoTipo,
} from '../../domain/read-models/productividad-reporte/productividad-reporte-data';

const VACIO = '—';

const TIPOS: Record<ProductividadTrabajoTipo, string> = {
  TICKET: 'Ticket',
  INSTALACION: 'Instalación',
  DESINSTALACION: 'Desinstalación',
};

const ROLES: Record<ProductividadRol, string> = {
  RESPONSABLE: 'Responsable',
  APOYO: 'Apoyo',
};

export class ProductividadReporteXlsxMapper {
  static toDocument(data: ProductividadReporteData): XlsxDocument {
    return {
      filename: this.buildFilename(data),

      timezone: TZ,

      sheets: [
        {
          name: '01 Resumen',

          title: 'Productividad técnica',

          tables: [
            this.buildInfoTable(data),

            this.buildFiltrosTable(data),

            this.buildIndicadoresTable(data),
          ],
        },

        {
          name: '02 Técnicos',

          title: 'Trabajos terminados por técnico',

          tables: [this.buildTecnicosTable(data)],
        },

        {
          name: '03 Trabajos',

          title: 'Cada trabajo terminado (uno por técnico participante)',

          tables: [this.buildTrabajosTable(data)],
        },
      ],
    };
  }

  // 01 - RESUMEN

  private static buildInfoTable(data: ProductividadReporteData): XlsxTable {
    const { metadata } = data;

    return {
      title: 'Información del reporte',

      headers: ['Concepto', 'Valor'],

      widths: [46, 64],

      rows: [
        ['Generado', this.formatDateTime(metadata.generadoEn)],

        ['Trabajos terminados desde', this.formatDate(metadata.desdeInclusivo)],

        [
          'Trabajos terminados hasta',
          this.formatDate(
            dayjs(metadata.hastaExclusivo).tz(TZ).subtract(1, 'day').toDate(),
          ),
        ],

        [
          'Qué cuenta',
          'Tickets resueltos, instalaciones y desinstalaciones completadas, en el día en que se terminaron',
        ],

        [
          'Un trabajo con dos técnicos',
          'Cuenta una vez para cada uno; en el total del resumen cuenta cada participación',
        ],
      ],
    };
  }

  private static buildFiltrosTable(data: ProductividadReporteData): XlsxTable {
    const { tecnicoIds } = data.metadata;

    return {
      title: 'Filtros aplicados',

      headers: ['Filtro', 'Valor'],

      rows: [
        [
          'Técnicos (ID)',
          tecnicoIds.length === 0 ? 'Todos los activos' : tecnicoIds.join(', '),
        ],
      ],
    };
  }

  private static buildIndicadoresTable(data: ProductividadReporteData): XlsxTable {
    const { resumen } = data;

    return {
      title: 'Indicadores',

      headers: ['Concepto', 'Valor'],

      columnFormats: [null, 'integer'],

      rows: [
        ['Técnicos con trabajo terminado', resumen.tecnicosConTrabajo],

        ['Técnicos sin actividad en el rango', resumen.tecnicosSinActividad],

        ['Participaciones en trabajos terminados', resumen.totalTrabajos],

        ['Tickets resueltos', resumen.tickets],

        ['Instalaciones completadas', resumen.instalaciones],

        ['Desinstalaciones completadas', resumen.desinstalaciones],
      ],
    };
  }

  // 02 - TÉCNICOS

  private static buildTecnicosTable(data: ProductividadReporteData): XlsxTable {
    return {
      headers: [
        'ID',
        'Técnico',
        'Trabajos terminados',
        'Días con trabajo',
        'Trabajos por día activo',
        'Tickets resueltos',
        'Como responsable',
        'Tiempo registrado por ticket (h:mm)',
        'Abrir a cerrar, promedio (h:mm)',
        'Instalaciones',
        'Como responsable',
        'Tiempo por instalación (h:mm)',
        'Desinstalaciones',
        'Equipos recuperados',
        '% equipo recuperado',
        'Tickets abiertos ahora',
      ],

      widths: [8, 28, 12, 10, 12, 10, 12, 16, 16, 12, 12, 16, 14, 12, 12, 12],

      columnFormats: [
        'integer',
        null,
        'integer',
        'integer',
        'decimal',
        'integer',
        'integer',
        'duration',
        'duration',
        'integer',
        'integer',
        'duration',
        'integer',
        'integer',
        'percentage',
        'integer',
      ],

      totals: [
        null,
        null,
        'sum',
        null,
        null,
        'sum',
        'sum',
        null,
        null,
        'sum',
        'sum',
        null,
        'sum',
        'sum',
        null,
        'sum',
      ],

      rows: data.tecnicos.map((t) => [
        t.tecnicoId,

        t.nombre,

        t.totalTrabajos,

        t.diasConTrabajo,

        t.trabajosPorDiaActivo,

        t.ticketsResueltos,

        t.ticketsComoResponsable,

        t.tiempoPromedioTicketMinutos,

        t.resolucionPromedioMinutos,

        t.instalaciones,

        t.instalacionesComoResponsable,

        t.tiempoPromedioInstalacionMinutos,

        t.desinstalaciones,

        t.equiposRecuperados,

        t.porcentajeEquipoRecuperado,

        t.ticketsAbiertosAhora,
      ]),
    };
  }

  // 03 - TRABAJOS

  private static buildTrabajosTable(data: ProductividadReporteData): XlsxTable {
    return {
      headers: [
        'Terminado',
        'Técnico',
        'Rol',
        'Tipo',
        'ID',
        'Cliente',
        'Detalle',
        'Tiempo del técnico (h:mm)',
        'Abrir a cerrar (h:mm)',
        'Equipo recuperado',
      ],

      widths: [18, 28, 14, 16, 8, 30, 36, 14, 14, 12],

      columnFormats: [
        'datetime',
        null,
        null,
        null,
        'integer',
        null,
        null,
        'duration',
        'duration',
        null,
      ],

      rows: data.trabajos.map((t) => [
        t.finalizadoEn,

        t.tecnicoNombre,

        ROLES[t.rol],

        TIPOS[t.tipo],

        t.trabajoId,

        t.cliente ?? VACIO,

        t.detalle ?? VACIO,

        t.tiempoMinutos,

        t.tiempoTotalMinutos,

        t.equipoRecuperado === null
          ? VACIO
          : t.equipoRecuperado
            ? 'Sí'
            : 'No',
      ]),
    };
  }

  // HELPERS

  private static buildFilename(data: ProductividadReporteData): string {
    const desde = dayjs(data.metadata.desdeInclusivo).tz(TZ).format('YYYY-MM-DD');

    const hasta = dayjs(data.metadata.hastaExclusivo)
      .tz(TZ)
      .subtract(1, 'day')
      .format('YYYY-MM-DD');

    return `productividad-tecnica_${desde}_a_${hasta}.xlsx`;
  }

  private static formatDate(value: Date): string {
    return dayjs(value).tz(TZ).format('DD/MM/YYYY');
  }

  private static formatDateTime(value: Date): string {
    return dayjs(value).tz(TZ).format('DD/MM/YYYY HH:mm');
  }
}
