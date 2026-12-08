import { inicioDiaNegocio } from 'src/common/reloj/fecha-negocio';

import type {
  MorosidadCasoRow,
  MorosidadClienteInfo,
  MorosidadFacturaRow,
} from '../../../domain/read-models/morosidad-reporte/morosidad-reporte-data';

import { MorosidadReporteDataBuilder } from './morosidad-reporte-data.builder';

const HOY = inicioDiaNegocio('2026-12-08');

const cliente = (
  id: number,
  extra: Partial<MorosidadClienteInfo> = {},
): MorosidadClienteInfo => ({
  clienteId: id,
  nombre: `Cliente ${id}`,
  telefono: '5555-0000',
  direccion: null,
  zonaId: 1,
  zona: 'Zona A',
  sector: null,
  plan: 'Plan 10',
  precioPlan: 200,
  estadoCliente: 'ACTIVO',
  estadoCobranza: 'ATRASADO',
  excluidoDelCorte: false,
  ultimoPago: null,
  ...extra,
});

const factura = (
  id: number,
  clienteId: number,
  dia: string,
  saldo: number,
): MorosidadFacturaRow => ({
  facturaId: id,
  clienteId,
  periodo: dia.slice(0, 7).replace('-', ''),
  fechaPagoEsperada: inicioDiaNegocio(dia),
  estadoFactura: 'PENDIENTE',
  montoFactura: saldo,
  saldoPendiente: saldo,
});

const caso = (
  clienteId: number,
  extra: Partial<MorosidadCasoRow> = {},
): MorosidadCasoRow => ({
  casoId: clienteId * 10,
  clienteId,
  clienteNombre: `Cliente ${clienteId}`,
  zonaId: 1,
  zona: 'Zona A',
  estado: 'ABIERTO',
  facturasVencidasAlAbrir: 2,
  montoVencidoAlAbrir: 400,
  estadoAviso: 'ENVIADO',
  avisoEnviadoEn: null,
  cortarDesde: inicioDiaNegocio('2026-12-05'),
  suspendidoEn: null,
  creadoEn: inicioDiaNegocio('2026-11-20'),
  ...extra,
});

const metadata = {
  generadoEn: new Date(),
  fechaCorte: HOY,
  zonaIds: [],
  sectorIds: [],
  estadosCobranza: [],
  diasAtrasoMinimo: 0,
};

describe('MorosidadReporteDataBuilder', () => {
  it('cuenta los días de atraso por día de Guatemala', () => {
    expect(
      MorosidadReporteDataBuilder.diasDeAtraso(inicioDiaNegocio('2026-12-07'), HOY),
    ).toBe(1);

    expect(
      MorosidadReporteDataBuilder.diasDeAtraso(inicioDiaNegocio('2026-10-09'), HOY),
    ).toBe(60);
  });

  it('agrupa por cliente, ordena por atraso y arma tramos', () => {
    const data = MorosidadReporteDataBuilder.build({
      metadata,

      facturas: [
        factura(1, 1, '2026-11-05', 200),
        factura(2, 1, '2026-12-05', 200.1),
        factura(3, 2, '2026-06-01', 150),
      ],

      clientes: [cliente(1), cliente(2, { precioPlan: 100 })],

      casos: [caso(1)],

      zonas: [
        { zonaId: 1, nombre: 'Zona A', modoCorte: 'CON_APROBACION', diasGraciaCorte: 5 },
      ],
    });

    expect(data.clientes.map((c) => c.clienteId)).toEqual([2, 1]);

    expect(data.clientes[1].facturasVencidas).toBe(2);

    expect(data.clientes[1].saldoVencido).toBe(400.1);

    expect(data.clientes[1].diasAtraso).toBe(33);

    expect(data.clientes[1].tramo).toBe('31–60 días');

    expect(data.clientes[0].tramo).toBe('Más de 180 días');

    expect(data.resumen.facturasVencidas).toBe(3);

    expect(data.resumen.saldoVencido).toBe(550.1);

    expect(data.resumen.ingresoMensualEnRiesgo).toBe(300);

    expect(data.resumen.nuncaHanPagado).toBe(2);

    expect(data.tramos.reduce((total, t) => total + t.clientes, 0)).toBe(2);
  });

  it('marca listo para corte solo si el día llegó y no está excluido', () => {
    const base = {
      metadata,
      facturas: [
        factura(1, 1, '2026-11-05', 100),
        factura(2, 2, '2026-11-05', 100),
        factura(3, 3, '2026-11-05', 100),
      ],
      zonas: [],
    };

    const data = MorosidadReporteDataBuilder.build({
      ...base,

      clientes: [cliente(1), cliente(2, { excluidoDelCorte: true }), cliente(3)],

      casos: [
        caso(1),
        caso(2),
        caso(3, { cortarDesde: inicioDiaNegocio('2026-12-09') }),
      ],
    });

    expect(data.resumen.listosParaCorte).toBe(1);

    expect(data.resumen.clientesExcluidosDelCorte).toBe(1);

    expect(data.resumen.clientesConCaso).toBe(3);
  });

  it('respeta el atraso mínimo y deja fuera sus facturas', () => {
    const data = MorosidadReporteDataBuilder.build({
      metadata: { ...metadata, diasAtrasoMinimo: 30 },

      facturas: [factura(1, 1, '2026-12-01', 100), factura(2, 2, '2026-10-01', 100)],

      clientes: [cliente(1), cliente(2)],

      casos: [],

      zonas: [],
    });

    expect(data.clientes).toHaveLength(1);

    expect(data.facturas).toHaveLength(1);

    expect(data.facturas[0].clienteId).toBe(2);
  });
});
