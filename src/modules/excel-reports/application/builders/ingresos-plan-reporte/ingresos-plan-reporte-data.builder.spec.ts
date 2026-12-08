import { resolverPeriodosIngresos } from '../../factory/ingresos-plan-report/ingresos-plan-periodos.factory';

import type {
  IngresosPlanClienteRow,
  IngresosPlanInfo,
} from '../../../domain/read-models/ingresos-plan-reporte/ingresos-plan-reporte-data';

import { IngresosPlanReporteDataBuilder } from './ingresos-plan-reporte-data.builder';

const plan = (planId: number, nombre: string, precio: number): IngresosPlanInfo => ({
  planId,
  nombre,
  velocidad: '10 Mbps',
  precio,
  estado: 'ACTIVO',
});

const cliente = (
  clienteId: number,
  planId: number | null,
  extra: Partial<IngresosPlanClienteRow> = {},
): IngresosPlanClienteRow => ({
  clienteId,
  nombre: `Cliente ${clienteId}`,
  activo: true,
  planId,
  zonaId: 1,
  zona: 'Zona A',
  tieneFechaDesinstalacion: false,
  ...extra,
});

const metadata = { generadoEn: new Date(), periodos: ['202612'], planIds: [], zonaIds: [] };

describe('IngresosPlanReporteDataBuilder', () => {
  it('calcula el ingreso esperado con los clientes facturables y aparta los que no se facturan', () => {
    const data = IngresosPlanReporteDataBuilder.build({
      metadata,

      planes: [plan(1, 'Básico', 199.99), plan(2, 'Premium', 400)],

      clientes: [
        cliente(1, 1),
        cliente(2, 1),
        cliente(3, 1, { activo: false }),
        cliente(4, 2),
        cliente(5, 2, { zonaId: null, zona: null }),
        cliente(6, null),
        cliente(7, 2, { tieneFechaDesinstalacion: true }),
      ],

      facturacion: [
        { planId: 1, periodo: '202612', facturas: 2, facturado: 399.98, cobrado: 199.99, pendiente: 199.99 },
        { planId: null, periodo: '202612', facturas: 1, facturado: 100, cobrado: 0, pendiente: 100 },
      ],
    });

    const basico = data.planes.find((p) => p.plan === 'Básico')!;

    expect(basico.clientesFacturables).toBe(2);

    expect(basico.clientesSuspendidos).toBe(1);

    expect(basico.ingresoMensualEsperado).toBe(399.98);

    expect(data.resumen.clientesFacturables).toBe(3);

    expect(data.resumen.ingresoMensualEsperado).toBe(799.98);

    expect(data.resumen.ingresoDetenidoPorSuspension).toBe(199.99);

    expect(data.resumen.activosSinFacturar).toBe(3);

    expect(data.sinFacturar.map((f) => f.motivo).sort()).toEqual([
      'FECHA_DE_DESINSTALACION',
      'SIN_PLAN',
      'SIN_ZONA',
    ]);

    expect(data.resumen.facturado).toBe(499.98);

    expect(data.resumen.cobrado).toBe(199.99);

    expect(data.planes.some((p) => p.plan === 'Sin plan')).toBe(true);
  });
});

describe('resolverPeriodosIngresos', () => {
  const ahora = new Date('2026-12-08T15:00:00Z');

  it('usa el mes en curso sin parámetros y lista el rango completo', () => {
    expect(resolverPeriodosIngresos(undefined, undefined, ahora)).toEqual(['202612']);

    expect(resolverPeriodosIngresos('202511', '202602', ahora)).toEqual([
      '202511',
      '202512',
      '202601',
      '202602',
    ]);
  });

  it('rechaza rangos al revés o de más de 24 meses', () => {
    expect(() => resolverPeriodosIngresos('202612', '202611', ahora)).toThrow();

    expect(() => resolverPeriodosIngresos('202301', '202512', ahora)).toThrow();
  });
});
