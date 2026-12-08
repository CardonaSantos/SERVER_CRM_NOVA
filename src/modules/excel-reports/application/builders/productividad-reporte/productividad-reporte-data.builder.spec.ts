import type { ProductividadTrabajoRow } from '../../../domain/read-models/productividad-reporte/productividad-reporte-data';

import { resolverRangoDias } from '../../factory/productividad-report/rango-dias.factory';

import { ProductividadReporteDataBuilder } from './productividad-reporte-data.builder';

const trabajo = (
  tipo: ProductividadTrabajoRow['tipo'],
  trabajoId: number,
  tecnicoId: number,
  finalizadoEn: string,
  extra: Partial<ProductividadTrabajoRow> = {},
): ProductividadTrabajoRow => ({
  tipo,
  trabajoId,
  tecnicoId,
  tecnicoNombre: `Técnico ${tecnicoId}`,
  rol: 'RESPONSABLE',
  cliente: 'Cliente',
  detalle: null,
  finalizadoEn: new Date(finalizadoEn),
  tiempoMinutos: null,
  tiempoTotalMinutos: null,
  equipoRecuperado: null,
  ...extra,
});

const metadata = {
  generadoEn: new Date(),
  desdeInclusivo: new Date('2026-12-01T06:00:00Z'),
  hastaExclusivo: new Date('2026-12-09T06:00:00Z'),
  tecnicoIds: [],
};

describe('ProductividadReporteDataBuilder', () => {
  it('suma por técnico, cuenta días de Guatemala y promedia solo lo medido', () => {
    const data = ProductividadReporteDataBuilder.build({
      metadata,

      tecnicos: [
        { tecnicoId: 1, nombre: 'Ana' },
        { tecnicoId: 2, nombre: 'Beto' },
        { tecnicoId: 3, nombre: 'Sin actividad' },
      ],

      trabajos: [
        // 02:00 UTC del 6 = 20:00 del 5 en Guatemala; mismo día que el siguiente
        trabajo('TICKET', 10, 1, '2026-12-06T02:00:00Z', { tiempoMinutos: 60, tiempoTotalMinutos: 300 }),
        trabajo('TICKET', 11, 1, '2026-12-05T18:00:00Z', { tiempoMinutos: 30, tiempoTotalMinutos: null, rol: 'APOYO' }),
        trabajo('INSTALACION', 20, 1, '2026-12-07T15:00:00Z', { tiempoMinutos: 90 }),
        trabajo('DESINSTALACION', 30, 1, '2026-12-07T16:00:00Z', { equipoRecuperado: true }),
        trabajo('DESINSTALACION', 31, 1, '2026-12-07T17:00:00Z', { equipoRecuperado: false }),
        trabajo('DESINSTALACION', 32, 1, '2026-12-07T18:00:00Z', { equipoRecuperado: null }),
        trabajo('TICKET', 12, 2, '2026-12-08T15:00:00Z'),
      ],

      carga: [{ tecnicoId: 2, ticketsAbiertos: 4 }],
    });

    const ana = data.tecnicos[0];

    expect(ana.nombre).toBe('Ana');

    expect(ana.totalTrabajos).toBe(6);

    expect(ana.diasConTrabajo).toBe(2);

    expect(ana.trabajosPorDiaActivo).toBe(3);

    expect(ana.ticketsResueltos).toBe(2);

    expect(ana.ticketsComoResponsable).toBe(1);

    expect(ana.tiempoPromedioTicketMinutos).toBe(45);

    expect(ana.resolucionPromedioMinutos).toBe(300);

    expect(ana.tiempoPromedioInstalacionMinutos).toBe(90);

    expect(ana.porcentajeEquipoRecuperado).toBe(0.5);

    expect(data.tecnicos.find((t) => t.tecnicoId === 2)!.ticketsAbiertosAhora).toBe(4);

    expect(data.resumen.tecnicosSinActividad).toBe(1);

    expect(data.resumen.totalTrabajos).toBe(7);

    expect(data.trabajos[0].trabajoId).toBe(12);
  });

  it('incluye a quien trabajó aunque no esté en la lista de técnicos activos', () => {
    const data = ProductividadReporteDataBuilder.build({
      metadata,

      tecnicos: [],

      trabajos: [trabajo('TICKET', 1, 9, '2026-12-05T18:00:00Z')],

      carga: [],
    });

    expect(data.tecnicos).toHaveLength(1);

    expect(data.tecnicos[0].nombre).toBe('Técnico 9');
  });
});

describe('resolverRangoDias', () => {
  const ahora = new Date('2026-12-08T15:00:00Z');

  it('usa del día 1 del mes a hoy por defecto y deja el final exclusivo', () => {
    const rango = resolverRangoDias(undefined, undefined, ahora);

    expect(rango.desdeInclusivo.toISOString()).toBe('2026-12-01T06:00:00.000Z');

    expect(rango.hastaExclusivo.toISOString()).toBe('2026-12-09T06:00:00.000Z');
  });

  it('rechaza rangos al revés o de más de un año', () => {
    expect(() => resolverRangoDias('2026-12-05', '2026-12-01', ahora)).toThrow();

    expect(() => resolverRangoDias('2025-01-01', '2026-12-01', ahora)).toThrow();
  });
});
