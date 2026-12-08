import type {
  PppoeClienteRow,
  PppoeCuentaRow,
  PppoeHallazgoResumenRow,
  PppoeHallazgoRow,
  PppoeHallazgoTipo,
  PppoeReporteData,
  PppoeReporteMetadata,
  PppoeReporteResumen,
  PppoeSinCuentaRow,
  PppoeSituacionRow,
  PppoeSituacionSinCuenta,
  PppoeZonaRow,
} from '../../../domain/read-models/pppoe-reporte/pppoe-reporte-data';

export interface PppoeBuilderInput {
  metadata: PppoeReporteMetadata;

  ahora: Date;

  /** Clientes vivos en los estados pedidos. */
  clientes: PppoeClienteRow[];

  /** Clientes eliminados, desinstalados o suspendidos con la cuenta ACTIVA. */
  conCuentaActivaIndebida: PppoeClienteRow[];
}

/** Un cambio de estado que lleva más de esto sin completarse se considera atascado. */
export const PPPOE_CUENTA_ATASCADA_DIAS = 2;

const ESTADOS_TRANSITORIOS = [
  'PENDIENTE_CREACION',
  'EN_INSTALACION',
  'PENDIENTE_ACTIVACION',
  'EN_ACTIVACION',
  'EN_SUSPENSION',
  'EN_DESINSTALACION',
];

const ESTADOS_ACTIVOS = ['ACTIVA', 'EN_ACTIVACION'];

const ESTADOS_SUSPENDIDOS = ['SUSPENDIDA', 'EN_SUSPENSION'];

const SITUACIONES: PppoeSituacionSinCuenta[] = [
  'ACCESO_PPPOE_SIN_CUENTA',
  'SIN_ACCESO',
  'ACCESO_OTRO_METODO',
];

const TIPOS: PppoeHallazgoTipo[] = [
  'CUENTA_ACTIVA_CLIENTE_NO_ACTIVO',
  'CUENTA_SUSPENDIDA_CLIENTE_ACTIVO',
  'CUENTA_CON_ERROR',
  'CUENTA_ATASCADA',
];

const SIN_ZONA = 'Sin zona';

const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Fracción 0–1: el formato de porcentaje de Excel la multiplica por 100. */
const fraccion = (parte: number, total: number): number =>
  total > 0 ? parte / total : 0;

export class PppoeReporteDataBuilder {
  static situacionDe(cliente: PppoeClienteRow): PppoeSituacionSinCuenta {
    if (cliente.accesos.length === 0) return 'SIN_ACCESO';

    return cliente.accesos.some((a) => a.metodoAutenticacion === 'PPPOE')
      ? 'ACCESO_PPPOE_SIN_CUENTA'
      : 'ACCESO_OTRO_METODO';
  }

  static build(input: PppoeBuilderInput): PppoeReporteData {
    const sinCuenta = input.clientes
      .filter((cliente) => cliente.cuentas.length === 0)
      .map((cliente) => this.toSinCuenta(cliente))
      .sort(
        (a, b) =>
          SITUACIONES.indexOf(a.situacion) - SITUACIONES.indexOf(b.situacion) ||
          (a.zona ?? '').localeCompare(b.zona ?? '', 'es') ||
          a.nombre.localeCompare(b.nombre, 'es'),
      );

    const hallazgos = this.buildHallazgos(input);

    return {
      metadata: input.metadata,

      resumen: this.buildResumen(input.clientes, sinCuenta, hallazgos.length),

      situaciones: SITUACIONES.map(
        (situacion): PppoeSituacionRow => ({
          situacion,
          clientes: sinCuenta.filter((c) => c.situacion === situacion).length,
        }),
      ),

      hallazgosPorTipo: TIPOS.map(
        (tipo): PppoeHallazgoResumenRow => ({
          tipo,
          cantidad: hallazgos.filter((h) => h.tipo === tipo).length,
        }),
      ),

      zonas: this.buildZonas(input.clientes, hallazgos),

      sinCuenta,

      hallazgos,
    };
  }

  private static toSinCuenta(cliente: PppoeClienteRow): PppoeSinCuentaRow {
    const acceso = cliente.accesos[0];

    return {
      clienteId: cliente.clienteId,
      nombre: cliente.nombre,
      telefono: cliente.telefono,
      zona: cliente.zona,
      sector: cliente.sector,
      plan: cliente.plan,
      estadoCliente: cliente.estadoCliente,
      estadoCobranza: cliente.estadoCobranza,
      situacion: this.situacionDe(cliente),
      metodoAcceso: acceso?.metodoAutenticacion ?? null,
      tecnologia: acceso?.tecnologia ?? null,
      routerLegado: cliente.routerLegado,
      fechaInstalacion: cliente.fechaInstalacion,
    };
  }

  private static buildResumen(
    clientes: PppoeClienteRow[],
    sinCuenta: PppoeSinCuentaRow[],
    hallazgos: number,
  ): PppoeReporteResumen {
    return {
      clientesRevisados: clientes.length,

      conCuentaVigente: clientes.length - sinCuenta.length,

      sinCuenta: sinCuenta.length,

      porcentajeConCuenta: fraccion(
        clientes.length - sinCuenta.length,
        clientes.length,
      ),

      sinCuentaActivos: sinCuenta.filter((c) => c.estadoCliente === 'ACTIVO')
        .length,

      sinCuentaConRouterLegado: sinCuenta.filter((c) => c.routerLegado !== null)
        .length,

      hallazgos,
    };
  }

  private static buildHallazgos(input: PppoeBuilderInput): PppoeHallazgoRow[] {
    const limite = input.ahora.getTime() - PPPOE_CUENTA_ATASCADA_DIAS * MS_POR_DIA;

    const filas: PppoeHallazgoRow[] = [];

    const agregar = (
      tipo: PppoeHallazgoTipo,
      cliente: PppoeClienteRow,
      cuenta: PppoeCuentaRow,
    ): void => {
      filas.push({
        tipo,
        clienteId: cliente.clienteId,
        nombre: cliente.nombre,
        zona: cliente.zona,
        estadoCliente: cliente.estadoCliente,
        estadoCobranza: cliente.estadoCobranza,
        eliminado: cliente.eliminado,
        usuario: cuenta.usuario,
        estadoCuenta: cuenta.estado,
        ultimaSincronizacionEn: cuenta.ultimaSincronizacionEn,
        ultimoError: cuenta.ultimoError,
        actualizadoEn: cuenta.actualizadoEn,
      });
    };

    for (const cliente of input.conCuentaActivaIndebida) {
      for (const cuenta of cliente.cuentas) {
        if (ESTADOS_ACTIVOS.includes(cuenta.estado)) {
          agregar('CUENTA_ACTIVA_CLIENTE_NO_ACTIVO', cliente, cuenta);
        }
      }
    }

    for (const cliente of input.clientes) {
      for (const cuenta of cliente.cuentas) {
        if (
          cliente.estadoCliente === 'ACTIVO' &&
          ESTADOS_SUSPENDIDOS.includes(cuenta.estado)
        ) {
          agregar('CUENTA_SUSPENDIDA_CLIENTE_ACTIVO', cliente, cuenta);
        }

        if (cuenta.ultimoError) {
          agregar('CUENTA_CON_ERROR', cliente, cuenta);
        }

        if (
          ESTADOS_TRANSITORIOS.includes(cuenta.estado) &&
          cuenta.actualizadoEn.getTime() < limite
        ) {
          agregar('CUENTA_ATASCADA', cliente, cuenta);
        }
      }
    }

    return filas.sort(
      (a, b) =>
        TIPOS.indexOf(a.tipo) - TIPOS.indexOf(b.tipo) ||
        a.nombre.localeCompare(b.nombre, 'es'),
    );
  }

  private static buildZonas(
    clientes: PppoeClienteRow[],
    hallazgos: PppoeHallazgoRow[],
  ): PppoeZonaRow[] {
    const zonas = [...new Set(clientes.map((c) => c.zona ?? SIN_ZONA))];

    const zonaPorCliente = new Map(
      clientes.map((c) => [c.clienteId, c.zona ?? SIN_ZONA]),
    );

    return zonas
      .map((zona) => {
        const delaZona = clientes.filter((c) => (c.zona ?? SIN_ZONA) === zona);

        const sinCuenta = delaZona.filter((c) => c.cuentas.length === 0).length;

        return {
          zona,

          clientes: delaZona.length,

          conCuenta: delaZona.length - sinCuenta,

          sinCuenta,

          porcentajeConCuenta: fraccion(delaZona.length - sinCuenta, delaZona.length),

          hallazgos: hallazgos.filter(
            (h) => (zonaPorCliente.get(h.clienteId) ?? h.zona ?? SIN_ZONA) === zona,
          ).length,
        };
      })
      .sort((a, b) => b.sinCuenta - a.sinCuenta || a.zona.localeCompare(b.zona, 'es'));
  }
}
