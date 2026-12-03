import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { ZONA_HORARIA_NEGOCIO } from 'src/common/reloj/fecha-negocio';
import { dayjs } from 'src/Utils/dayjs.config';
import { FacturasHojaPort } from '../../application/ports/facturas-hoja.port';
import { sumar } from '../../domain/policies/dinero.policy';
import { FacturaDeReporte } from '../../domain/read-models/factura.read-model';

const PAGOS: Partial<ExcelJS.Column>[] = [
  { header: 'Fecha de pago', key: 'fecha', width: 18 },
  { header: 'Cliente', key: 'cliente', width: 35 },
  { header: 'Factura', key: 'factura', width: 10 },
  { header: 'Mes facturado', key: 'periodo', width: 16 },
  { header: 'Monto (Q)', key: 'monto', width: 14 },
  { header: 'Método', key: 'metodo', width: 12 },
  { header: 'Boleta o transferencia', key: 'boleta', width: 26 },
  { header: 'Registrado por', key: 'cobrador', width: 25 },
];

const FACTURAS: Partial<ExcelJS.Column>[] = [
  { header: 'Factura', key: 'factura', width: 10 },
  { header: 'Cliente', key: 'cliente', width: 35 },
  { header: 'Teléfono', key: 'telefono', width: 15 },
  { header: 'Sector', key: 'sector', width: 20 },
  { header: 'Mes facturado', key: 'periodo', width: 16 },
  { header: 'Estado', key: 'estado', width: 12 },
  { header: 'Monto (Q)', key: 'monto', width: 14 },
  { header: 'Pagado (Q)', key: 'pagado', width: 14 },
  { header: 'Saldo (Q)', key: 'saldo', width: 14 },
  { header: 'Vence', key: 'vence', width: 12 },
];

const dia = (fecha: Date, formato = 'DD/MM/YYYY'): string =>
  dayjs(fecha).tz(ZONA_HORARIA_NEGOCIO).format(formato);

/** `202611` → `noviembre 2026`. */
const mesFacturado = (periodo: string): string =>
  dayjs
    .utc(`${periodo.slice(0, 4)}-${periodo.slice(4, 6)}-01`)
    .locale('es')
    .format('MMMM YYYY');

@Injectable()
export class FacturasHojaXlsxAdapter implements FacturasHojaPort {
  async generar(facturas: FacturaDeReporte[]): Promise<Buffer> {
    const libro = new ExcelJS.Workbook();

    const pagos = facturas
      .flatMap((f) => f.pagos.map((p) => ({ f, p })))
      .sort((a, b) => a.p.fechaPago.getTime() - b.p.fechaPago.getTime());
    this.hoja(
      libro,
      'Pagos',
      PAGOS,
      pagos.map(({ f, p }) => ({
        fecha: dia(p.fechaPago, 'DD/MM/YYYY HH:mm'),
        cliente: f.cliente.nombre,
        factura: f.id,
        periodo: mesFacturado(f.periodo),
        monto: p.montoPagado,
        metodo: p.metodoPago,
        boleta: p.numeroBoleta,
        cobrador: p.cobrador,
      })),
      { monto: sumar(pagos.map(({ p }) => p.montoPagado)) },
    );

    // Las anuladas se listan, pero no suman.
    const vigentes = facturas.filter((f) => f.estado !== 'ANULADA');
    this.hoja(
      libro,
      'Facturas',
      FACTURAS,
      facturas.map((f) => ({
        factura: f.id,
        cliente: f.cliente.nombre,
        telefono: f.cliente.telefono,
        sector: f.cliente.sector,
        periodo: mesFacturado(f.periodo),
        estado: f.estado,
        monto: f.montoPago,
        pagado: f.pagado,
        saldo: f.saldoPendiente,
        vence: f.fechaPagoEsperada ? dia(f.fechaPagoEsperada) : null,
      })),
      {
        monto: sumar(vigentes.map((f) => f.montoPago)),
        pagado: sumar(vigentes.map((f) => f.pagado)),
        saldo: sumar(vigentes.map((f) => f.saldoPendiente)),
      },
    );

    return Buffer.from(await libro.xlsx.writeBuffer());
  }

  private hoja(
    libro: ExcelJS.Workbook,
    nombre: string,
    columnas: Partial<ExcelJS.Column>[],
    filas: Record<string, unknown>[],
    totales: Record<string, number>,
  ): void {
    const hoja = libro.addWorksheet(nombre, {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    hoja.columns = columnas;
    filas.forEach((fila) => hoja.addRow(fila));
    const total = hoja.addRow({ cliente: 'TOTAL', ...totales });
    total.font = { bold: true };
    hoja.getRow(1).font = { bold: true };
    Object.keys(totales).forEach((columna) => {
      hoja.getColumn(columna).numFmt = '#,##0.00';
    });
  }
}
