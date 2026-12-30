import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { ZONA_HORARIA_NEGOCIO } from 'src/common/reloj/fecha-negocio';
import { dayjs } from 'src/Utils/dayjs.config';
import { HistorialHojaPort } from '../../application/ports/historial-hoja.port';
import { TipoHistorial } from '../../domain/enums/tipo-historial.enum';
import { RegistroHistorial } from '../../domain/read-models/historial.read-model';

const HOJAS: Record<TipoHistorial, string> = {
  [TipoHistorial.TICKETS]: 'Tickets',
  [TipoHistorial.PAGOS]: 'Pagos cobrados',
  [TipoHistorial.FACTURAS]: 'Facturas generadas',
  [TipoHistorial.RUTAS]: 'Rutas de cobro',
  [TipoHistorial.INSTALACIONES]: 'Instalaciones',
  [TipoHistorial.DESINSTALACIONES]: 'Desinstalaciones',
};

const COLUMNAS: Partial<ExcelJS.Column>[] = [
  { header: 'Fecha', key: 'fecha', width: 18 },
  { header: 'Finalizado', key: 'fechaFin', width: 18 },
  { header: 'Registro', key: 'referencia', width: 42 },
  { header: 'Detalle', key: 'detalle', width: 40 },
  { header: 'Cliente', key: 'cliente', width: 35 },
  { header: 'Estado', key: 'estado', width: 18 },
  { header: 'Monto (Q)', key: 'monto', width: 14 },
  { header: 'Participación', key: 'participacion', width: 24 },
];

/** `EN_PROCESO` → `En proceso`. */
const legible = (valor: string): string => {
  const texto = valor.replace(/_/g, ' ').toLowerCase();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

const fechaDeGuatemala = (fecha: Date | null): string =>
  fecha ? dayjs(fecha).tz(ZONA_HORARIA_NEGOCIO).format('DD/MM/YYYY HH:mm') : '';

@Injectable()
export class HistorialHojaXlsxAdapter implements HistorialHojaPort {
  async generar(
    tipo: TipoHistorial,
    registros: RegistroHistorial[],
  ): Promise<Buffer> {
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet(HOJAS[tipo]);

    hoja.columns = COLUMNAS;
    hoja.getRow(1).font = { bold: true };
    hoja.getColumn('monto').numFmt = '#,##0.00';
    registros.forEach((r) =>
      hoja.addRow({
        fecha: fechaDeGuatemala(r.fecha),
        fechaFin: fechaDeGuatemala(r.fechaFin),
        referencia: r.referencia,
        detalle: r.detalle ?? '',
        cliente: r.cliente?.nombre ?? '',
        estado: r.estado ? legible(r.estado) : '',
        monto: r.monto,
        participacion: r.participacion.map(legible).join(', '),
      }),
    );

    return Buffer.from(await libro.xlsx.writeBuffer());
  }
}
