import { CobranzaReporteDataBuilder } from './cobranza-reporte-data.builder';

import { resolverRangoCobranza } from '../../factory/cobranza-report/cobranza-reporte-rango.factory';

import { FacturacionReporteMetodoPago as Metodo } from '../../../domain/enums/facturacion-report/facturacion-reporte-metodo-pago.enum';
import { FacturacionReporteOrigenPago as Origen } from '../../../domain/enums/facturacion-report/facturacion-reporte-origen-pago.enum';
import type { PagoReporteRow } from '../../../domain/read-models/facturacion-reporte/pago-reporte-row';

function pago(parcial: Partial<PagoReporteRow>): PagoReporteRow {
  return {
    pagoId: 1,
    facturaInternetId: 10,
    facturaPeriodo: '202612',
    clienteId: 100,
    clienteNombre: 'Cliente',
    montoPagado: 100,
    metodoPago: Metodo.EFECTIVO,
    origen: Origen.RUTA,
    fechaPago: new Date('2026-12-02T15:00:00Z'),
    cobradorId: 7,
    cobradorNombre: 'Ana',
    facturacionZonaId: null,
    facturacionZonaNombre: null,
    facturaRutaId: null,
    rutaId: null,
    rutaNombre: null,
    numeroBoleta: null,
    codigoConfirmacion: null,
    creadoEn: new Date('2026-12-02T15:00:00Z'),
    ...parcial,
  };
}

const metadata = {
  generadoEn: new Date(),
  fechaPagoDesdeInclusivo: new Date(),
  fechaPagoHastaExclusivo: new Date(),
  metodosPago: [],
  origenesPago: [],
  cobradorIds: [],
  rutaIds: [],
  zonaIds: [],
};

describe('CobranzaReporteDataBuilder', () => {
  it('suma por método, cobrador y día de Guatemala sin arrastrar decimales', () => {
    const data = CobranzaReporteDataBuilder.build({
      metadata,
      facturas: [],
      pagos: [
        pago({ pagoId: 1, montoPagado: 0.1 }),
        pago({ pagoId: 2, montoPagado: 0.2, metodoPago: Metodo.DEPOSITO }),
        // 02:00 UTC del día 3 sigue siendo el día 2 en Guatemala (UTC-6)
        pago({ pagoId: 3, montoPagado: 50, fechaPago: new Date('2026-12-03T02:00:00Z') }),
        pago({ pagoId: 4, montoPagado: 80, cobradorId: null, cobradorNombre: null, origen: Origen.EN_LINEA }),
      ],
    });

    expect(data.resumen.totalCobrado).toBe(130.3);
    expect(data.resumen.pagosSinCobrador).toBe(1);
    expect(data.cuadreDiario).toHaveLength(2);
    const ana = data.cuadreDiario.find((f) => f.cobradorId === 7)!;
    expect(ana.dia).toBe('2026-12-02');
    expect(ana).toMatchObject({ efectivo: 50.1, deposito: 0.2, total: 50.3, pagos: 3 });
  });
});

describe('resolverRangoCobranza', () => {
  it('usa días de Guatemala y deja el final exclusivo', () => {
    const r = resolverRangoCobranza('2026-12-01', '2026-12-02');
    expect(r.fechaPagoDesdeInclusivo.toISOString()).toBe('2026-12-01T06:00:00.000Z');
    expect(r.fechaPagoHastaExclusivo.toISOString()).toBe('2026-12-03T06:00:00.000Z');
  });

  it('rechaza rangos al revés o de más de un año', () => {
    expect(() => resolverRangoCobranza('2026-12-05', '2026-12-01')).toThrow();
    expect(() => resolverRangoCobranza('2025-01-01', '2026-12-01')).toThrow();
  });
});
