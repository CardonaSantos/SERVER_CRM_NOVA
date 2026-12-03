import * as ExcelJS from 'exceljs';
import { EstadoFactura } from '../../domain/enums/estado-factura.enum';
import { MetodoPago } from '../../domain/enums/metodo-pago.enum';
import { FacturaDeReporte } from '../../domain/read-models/factura.read-model';
import { FacturasHojaXlsxAdapter } from './facturas-hoja-xlsx.adapter';

const factura = (
  id: number,
  estado: EstadoFactura,
  montoPago: number,
): FacturaDeReporte => ({
  id,
  estado,
  periodo: '202603',
  cliente: { nombre: 'Ana Pérez', telefono: null, sector: null },
  montoPago,
  pagado: 0,
  saldoPendiente: 0,
  fechaPagoEsperada: null,
  pagos: [],
});

describe('Reporte de facturas en Excel', () => {
  it('lista los pagos y las facturas con su total, sin sumar las anuladas', async () => {
    const pagada = factura(1, EstadoFactura.PAGADA, 200);
    pagada.pagos = [
      {
        fechaPago: new Date('2026-03-06T02:00:00.000Z'),
        montoPagado: 200,
        metodoPago: MetodoPago.DEPOSITO,
        numeroBoleta: 'MICLAVE',
        cobrador: 'Luis',
      },
    ];

    const buffer = await new FacturasHojaXlsxAdapter().generar([
      pagada,
      factura(2, EstadoFactura.ANULADA, 999),
    ]);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(buffer as never);
    const filas = (nombre: string) =>
      libro.getWorksheet(nombre)!.getSheetValues().slice(1) as unknown[][];

    const [, pago, totalPagos] = filas('Pagos');
    expect(pago.slice(1)).toEqual([
      '05/03/2026 20:00',
      'Ana Pérez',
      1,
      'marzo 2026',
      200,
      'DEPOSITO',
      'MICLAVE',
      'Luis',
    ]);
    expect(totalPagos[5]).toBe(200);
    expect(filas('Facturas')).toHaveLength(4);
    expect(filas('Facturas')[3][7]).toBe(200);
  });
});
