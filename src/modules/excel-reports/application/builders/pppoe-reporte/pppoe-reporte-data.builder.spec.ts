import type {
  PppoeClienteRow,
  PppoeCuentaRow,
} from '../../../domain/read-models/pppoe-reporte/pppoe-reporte-data';

import { PppoeReporteDataBuilder } from './pppoe-reporte-data.builder';

const AHORA = new Date('2026-12-08T15:00:00Z');

const cuenta = (estado: string, extra: Partial<PppoeCuentaRow> = {}): PppoeCuentaRow => ({
  usuario: `u-${estado.toLowerCase()}`,
  estado,
  ultimaSincronizacionEn: null,
  ultimoError: null,
  actualizadoEn: new Date('2026-12-08T10:00:00Z'),
  ...extra,
});

const cliente = (
  clienteId: number,
  extra: Partial<PppoeClienteRow> = {},
): PppoeClienteRow => ({
  clienteId,
  nombre: `Cliente ${clienteId}`,
  telefono: null,
  zona: 'Zona A',
  sector: null,
  plan: 'Plan 10',
  estadoCliente: 'ACTIVO',
  estadoCobranza: 'AL_DIA',
  eliminado: false,
  desinstalado: false,
  fechaInstalacion: null,
  routerLegado: null,
  accesos: [],
  cuentas: [],
  ...extra,
});

const metadata = { generadoEn: AHORA, zonaIds: [], sectorIds: [], estadosCliente: [] };

describe('PppoeReporteDataBuilder', () => {
  it('separa a los clientes sin cuenta por situación', () => {
    const data = PppoeReporteDataBuilder.build({
      metadata,

      ahora: AHORA,

      clientes: [
        cliente(1, { cuentas: [cuenta('ACTIVA')] }),
        cliente(2),
        cliente(3, {
          accesos: [{ metodoAutenticacion: 'PPPOE', tecnologia: 'FIBRA_GPON', estado: 'PENDIENTE' }],
        }),
        cliente(4, {
          accesos: [{ metodoAutenticacion: 'DHCP', tecnologia: 'ETHERNET', estado: 'ACTIVO' }],
          routerLegado: 'MKT Core',
        }),
      ],

      conCuentaActivaIndebida: [],
    });

    expect(data.resumen.clientesRevisados).toBe(4);

    expect(data.resumen.conCuentaVigente).toBe(1);

    expect(data.resumen.sinCuenta).toBe(3);

    expect(data.resumen.sinCuentaConRouterLegado).toBe(1);

    expect(data.sinCuenta.map((c) => c.situacion)).toEqual([
      'ACCESO_PPPOE_SIN_CUENTA',
      'SIN_ACCESO',
      'ACCESO_OTRO_METODO',
    ]);

    expect(data.zonas[0].porcentajeConCuenta).toBe(0.25);
  });

  it('detecta los cuatro desajustes y no marca lo reciente como atascado', () => {
    const viejo = new Date('2026-12-01T10:00:00Z');

    const data = PppoeReporteDataBuilder.build({
      metadata,

      ahora: AHORA,

      clientes: [
        cliente(1, { cuentas: [cuenta('SUSPENDIDA')] }),
        cliente(2, { cuentas: [cuenta('ACTIVA', { ultimoError: 'Timeout del router' })] }),
        cliente(3, { cuentas: [cuenta('PENDIENTE_ACTIVACION', { actualizadoEn: viejo })] }),
        cliente(4, { cuentas: [cuenta('EN_ACTIVACION')] }),
        cliente(5, { estadoCliente: 'SUSPENDIDO', cuentas: [cuenta('SUSPENDIDA')] }),
      ],

      conCuentaActivaIndebida: [
        cliente(6, {
          estadoCliente: 'SUSPENDIDO',
          eliminado: true,
          cuentas: [cuenta('ACTIVA'), cuenta('SUSPENDIDA')],
        }),
      ],
    });

    expect(data.hallazgosPorTipo.map((h) => h.cantidad)).toEqual([1, 1, 1, 1]);

    expect(data.hallazgos.map((h) => h.clienteId)).toEqual([6, 1, 2, 3]);

    expect(data.hallazgos[0].eliminado).toBe(true);
  });
});
