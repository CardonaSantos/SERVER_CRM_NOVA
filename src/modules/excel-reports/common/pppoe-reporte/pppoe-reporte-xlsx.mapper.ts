import { dayjs } from 'src/Utils/dayjs.config';

import { TZ } from 'src/Utils/tzgt';

import { XlsxDocument, XlsxTable, XlsxTone } from '../../domain/ports/xlsx-writer.port';

import type {
  PppoeHallazgoTipo,
  PppoeReporteData,
  PppoeSituacionSinCuenta,
} from '../../domain/read-models/pppoe-reporte/pppoe-reporte-data';

import { PPPOE_CUENTA_ATASCADA_DIAS } from '../../application/builders/pppoe-reporte/pppoe-reporte-data.builder';

const VACIO = '—';

const SITUACIONES: Record<PppoeSituacionSinCuenta, string> = {
  ACCESO_PPPOE_SIN_CUENTA: 'Acceso PPPoE sin cuenta creada',
  SIN_ACCESO: 'Sin acceso registrado (cliente del sistema anterior)',
  ACCESO_OTRO_METODO: 'Acceso por otro método (no PPPoE)',
};

const HALLAZGOS: Record<PppoeHallazgoTipo, string> = {
  CUENTA_ACTIVA_CLIENTE_NO_ACTIVO:
    'Cuenta activa en un cliente eliminado, desinstalado o suspendido',
  CUENTA_SUSPENDIDA_CLIENTE_ACTIVO: 'Cuenta suspendida en un cliente activo',
  CUENTA_CON_ERROR: 'Cuenta con error de sincronización',
  CUENTA_ATASCADA: `Cambio de estado atascado (más de ${PPPOE_CUENTA_ATASCADA_DIAS} días)`,
};

const TONOS: Record<PppoeHallazgoTipo, XlsxTone> = {
  CUENTA_ACTIVA_CLIENTE_NO_ACTIVO: 'danger',
  CUENTA_SUSPENDIDA_CLIENTE_ACTIVO: 'warning',
  CUENTA_CON_ERROR: 'danger',
  CUENTA_ATASCADA: 'warning',
};

const METODOS: Record<string, string> = {
  PPPOE: 'PPPoE',
  DHCP: 'DHCP',
  IP_ESTATICA: 'IP estática',
  NINGUNO: 'Ninguno',
};

const TECNOLOGIAS: Record<string, string> = {
  FIBRA_GPON: 'Fibra GPON',
  INALAMBRICO: 'Inalámbrico',
  ETHERNET: 'Ethernet',
  OTRO: 'Otro',
};

export class PppoeReporteXlsxMapper {
  static toDocument(data: PppoeReporteData): XlsxDocument {
    return {
      filename: `clientes-pppoe_${dayjs(data.metadata.generadoEn)
        .tz(TZ)
        .format('YYYY-MM-DD')}.xlsx`,

      timezone: TZ,

      sheets: [
        {
          name: '01 Resumen',

          title: 'Clientes y acceso PPPoE',

          tables: [
            this.buildInfoTable(data),

            this.buildFiltrosTable(data),

            this.buildIndicadoresTable(data),

            this.buildSituacionesTable(data),

            this.buildHallazgosResumenTable(data),

            this.buildZonasTable(data),
          ],
        },

        {
          name: '02 Clientes sin PPPoE',

          title: 'Clientes que no tienen una cuenta PPPoE vigente',

          tables: [this.buildSinCuentaTable(data)],
        },

        {
          name: '03 Desajustes',

          title: 'Cuentas PPPoE que no cuadran con el cliente o que fallaron',

          tables: [this.buildHallazgosTable(data)],
        },
      ],
    };
  }

  // 01 - RESUMEN

  private static buildInfoTable(data: PppoeReporteData): XlsxTable {
    return {
      title: 'Información del reporte',

      headers: ['Concepto', 'Valor'],

      widths: [46, 60],

      rows: [
        ['Generado (foto de hoy)', this.formatDateTime(data.metadata.generadoEn)],

        [
          'Qué se revisa',
          'Clientes vivos (no eliminados ni desinstalados) y su cuenta PPPoE vigente (sin cuentas eliminadas ni canceladas)',
        ],
      ],
    };
  }

  private static buildFiltrosTable(data: PppoeReporteData): XlsxTable {
    const { metadata } = data;

    return {
      title: 'Filtros aplicados',

      headers: ['Filtro', 'Valor'],

      rows: [
        ['Zonas de facturación (ID)', this.formatIds(metadata.zonaIds)],

        ['Sectores (ID)', this.formatIds(metadata.sectorIds)],

        [
          'Estado del cliente',
          metadata.estadosCliente.length === 0
            ? 'Activos, suspendidos, en instalación y pendientes de activar'
            : metadata.estadosCliente.map((e) => this.etiqueta(e)).join(', '),
        ],
      ],
    };
  }

  private static buildIndicadoresTable(data: PppoeReporteData): XlsxTable {
    const { resumen } = data;

    return {
      title: 'Cobertura',

      headers: ['Concepto', 'Cantidad'],

      columnFormats: [null, 'integer'],

      rows: [
        ['Clientes revisados', resumen.clientesRevisados],

        ['Con cuenta PPPoE vigente', resumen.conCuentaVigente],

        ['Sin cuenta PPPoE', resumen.sinCuenta],

        ['De ellos, activos (se les factura)', resumen.sinCuentaActivos],

        ['De ellos, con router del sistema anterior', resumen.sinCuentaConRouterLegado],

        ['Desajustes o fallas en cuentas', resumen.hallazgos],
      ],
    };
  }

  private static buildSituacionesTable(data: PppoeReporteData): XlsxTable {
    return {
      title: 'Clientes sin cuenta PPPoE, por situación',

      headers: ['Situación', 'Clientes'],

      columnFormats: [null, 'integer'],

      totals: [null, 'sum'],

      rows: data.situaciones.map((fila) => [
        SITUACIONES[fila.situacion],

        fila.clientes,
      ]),
    };
  }

  private static buildHallazgosResumenTable(data: PppoeReporteData): XlsxTable {
    return {
      title: 'Desajustes y fallas',

      headers: ['Hallazgo', 'Cuentas'],

      columnFormats: [null, 'integer'],

      totals: [null, 'sum'],

      rows: data.hallazgosPorTipo.map((fila) => [
        HALLAZGOS[fila.tipo],

        fila.cantidad,
      ]),
    };
  }

  private static buildZonasTable(data: PppoeReporteData): XlsxTable {
    return {
      title: 'Por zona de facturación',

      headers: [
        'Zona',
        'Clientes',
        'Con cuenta',
        'Sin cuenta',
        '% con cuenta',
        'Desajustes',
      ],

      columnFormats: [null, 'integer', 'integer', 'integer', 'percentage', 'integer'],

      totals: [null, 'sum', 'sum', 'sum', null, 'sum'],

      rows: data.zonas.map((zona) => [
        zona.zona,

        zona.clientes,

        zona.conCuenta,

        zona.sinCuenta,

        zona.porcentajeConCuenta,

        zona.hallazgos,
      ]),
    };
  }

  // 02 - SIN CUENTA

  private static buildSinCuentaTable(data: PppoeReporteData): XlsxTable {
    return {
      headers: [
        'ID',
        'Cliente',
        'Teléfono',
        'Zona',
        'Sector',
        'Plan',
        'Estado del servicio',
        'Estado de cobranza',
        'Situación',
        'Método de acceso',
        'Tecnología',
        'Router anterior',
        'Instalado el',
      ],

      widths: [8, 30, 14, 18, 18, 20, 16, 16, 44, 14, 14, 20, 14],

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
        null,
        null,
        'date',
      ],

      rows: data.sinCuenta.map((fila) => [
        fila.clienteId,

        fila.nombre,

        fila.telefono ?? VACIO,

        fila.zona ?? VACIO,

        fila.sector ?? VACIO,

        fila.plan ?? VACIO,

        this.etiqueta(fila.estadoCliente),

        this.etiqueta(fila.estadoCobranza),

        SITUACIONES[fila.situacion],

        fila.metodoAcceso ? this.metodo(fila.metodoAcceso) : VACIO,

        fila.tecnologia ? (TECNOLOGIAS[fila.tecnologia] ?? fila.tecnologia) : VACIO,

        fila.routerLegado ?? VACIO,

        fila.fechaInstalacion,
      ]),
    };
  }

  // 03 - DESAJUSTES

  private static buildHallazgosTable(data: PppoeReporteData): XlsxTable {
    const sinTono = Array<XlsxTone | null>(11).fill(null);

    return {
      headers: [
        'Hallazgo',
        'ID cliente',
        'Cliente',
        'Zona',
        'Estado del cliente',
        'Estado de cobranza',
        'Usuario PPPoE',
        'Estado de la cuenta',
        'Última sincronización',
        'Último error',
        'Cuenta actualizada',
      ],

      widths: [52, 10, 30, 18, 18, 16, 22, 20, 18, 40, 18],

      columnFormats: [
        null,
        'integer',
        null,
        null,
        null,
        null,
        null,
        null,
        'datetime',
        null,
        'datetime',
      ],

      rows: data.hallazgos.map((fila) => [
        HALLAZGOS[fila.tipo],

        fila.clienteId,

        fila.nombre,

        fila.zona ?? VACIO,

        fila.eliminado
          ? `${this.etiqueta(fila.estadoCliente)} (eliminado)`
          : this.etiqueta(fila.estadoCliente),

        this.etiqueta(fila.estadoCobranza),

        fila.usuario,

        this.etiqueta(fila.estadoCuenta),

        fila.ultimaSincronizacionEn,

        fila.ultimoError ?? VACIO,

        fila.actualizadoEn,
      ]),

      tones: data.hallazgos.map((fila) => [TONOS[fila.tipo], ...sinTono.slice(1)]),
    };
  }

  // HELPERS

  private static metodo(valor: string): string {
    return METODOS[valor] ?? this.etiqueta(valor);
  }

  /** `PAGO_PENDIENTE` → `Pago pendiente`. */
  private static etiqueta(valor: string): string {
    if (valor === 'AL_DIA') return 'Al día';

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
