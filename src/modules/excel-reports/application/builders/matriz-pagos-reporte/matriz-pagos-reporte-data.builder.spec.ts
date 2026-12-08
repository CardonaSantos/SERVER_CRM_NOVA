import { inicioDiaNegocio } from 'src/common/reloj/fecha-negocio';

import { resolverPeriodosMatriz } from '../../factory/matriz-pagos-report/matriz-pagos-periodos.factory';

import type {
  MatrizPagosClienteInfo,
  MatrizPagosFacturaRow,
} from '../../../domain/read-models/matriz-pagos-reporte/matriz-pagos-reporte-data';

import { MatrizPagosReporteDataBuilder } from './matriz-pagos-reporte-data.builder';

const HOY = inicioDiaNegocio('2026-12-08');

const cliente = (clienteId: number): MatrizPagosClienteInfo => ({
  clienteId,
  nombre: `Cliente ${clienteId}`,
  telefono: null,
  telefonoReferencia: null,
  zona: 'Zona A',
  sector: null,
  plan: 'Plan 10',
  estadoCliente: 'ACTIVO',
});

const factura = (
  facturaId: number,
  clienteId: number,
  periodo: string,
  monto: number,
  saldo: number,
  cobrado: number,
  esperada = '2026-11-05',
): MatrizPagosFacturaRow => ({
  facturaId,
  clienteId,
  periodo,
  fechaPagoEsperada: inicioDiaNegocio(esperada),
  montoFactura: monto,
  saldoPendiente: saldo,
  cobrado,
});

const metadata = {
  generadoEn: new Date(),
  periodos: ['202610', '202611', '202612'],
  zonaIds: [],
  sectorIds: [],
  clienteIds: [],
  soloConDeuda: false,
};

describe('MatrizPagosReporteDataBuilder', () => {
  it('clasifica cada mes y deja vacío el que no tiene factura', () => {
    const data = MatrizPagosReporteDataBuilder.build({
      metadata,

      fechaCorte: HOY,

      facturas: [
        factura(1, 1, '202610', 200, 0, 200),
        factura(2, 1, '202611', 200, 100, 100),
        factura(3, 1, '202612', 200, 200, 0, '2026-12-05'),
        factura(4, 2, '202612', 200, 200, 0, '2026-12-20'),
      ],

      clientes: [cliente(1), cliente(2)],
    });

    const uno = data.clientes[0];

    expect(uno.celdas.map((c) => c.estado)).toEqual(['PAGADA', 'PARCIAL', 'VENCIDA']);

    expect(uno.totalFacturado).toBe(600);

    expect(uno.totalCobrado).toBe(300);

    expect(uno.totalPendiente).toBe(300);

    expect(uno.mesesConDeuda).toBe(2);

    const dos = data.clientes[1];

    expect(dos.celdas.map((c) => c.estado)).toEqual(['SIN_FACTURA', 'SIN_FACTURA', 'PENDIENTE']);

    expect(data.resumen.clientesConDeuda).toBe(2);

    expect(data.porMes[2].vencidas).toBe(1);

    expect(data.porMes[2].pendientes).toBe(1);

    expect(data.porMes[0].clientes).toBe(1);
  });

  it('suma dos facturas del mismo mes y respeta soloConDeuda', () => {
    const data = MatrizPagosReporteDataBuilder.build({
      metadata: { ...metadata, soloConDeuda: true },

      fechaCorte: HOY,

      facturas: [
        factura(1, 1, '202612', 100, 0, 100),
        factura(2, 1, '202612', 50, 0, 50),
        factura(3, 2, '202612', 100, 100, 0),
      ],

      clientes: [cliente(1), cliente(2)],
    });

    expect(data.clientes).toHaveLength(1);

    expect(data.clientes[0].cliente.clienteId).toBe(2);
  });

  it('suma dos facturas pagadas del mes como una sola celda pagada', () => {
    const celda = MatrizPagosReporteDataBuilder.celdaDe(
      [factura(1, 1, '202612', 100, 0, 100), factura(2, 1, '202612', 50, 0, 50)],
      HOY,
    );

    expect(celda.estado).toBe('PAGADA');

    expect(celda.facturado).toBe(150);
  });
});

describe('resolverPeriodosMatriz', () => {
  const ahora = new Date('2026-12-08T15:00:00Z');

  it('usa los últimos seis meses por defecto y respeta los extremos', () => {
    expect(resolverPeriodosMatriz(undefined, undefined, ahora)).toEqual([
      '202607',
      '202608',
      '202609',
      '202610',
      '202611',
      '202612',
    ]);

    expect(resolverPeriodosMatriz('202611', undefined, ahora)).toEqual(['202611', '202612']);

    expect(resolverPeriodosMatriz(undefined, '202603', ahora)).toHaveLength(6);
  });

  it('rechaza rangos al revés o de más de 24 meses', () => {
    expect(() => resolverPeriodosMatriz('202612', '202611', ahora)).toThrow();

    expect(() => resolverPeriodosMatriz('202301', '202512', ahora)).toThrow();
  });
});
