import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';

import {
  GeneratedXlsx,
  XlsxCellValue,
  XlsxColumnFormat,
  XlsxDocument,
  XlsxHyperlink,
  XlsxSheet,
  XlsxTable,
  XlsxTone,
  XlsxWriterPort,
} from '../../domain/ports/xlsx-writer.port';

const HEADER_FILL = 'FF1F3A5F';
const HEADER_FONT = 'FFFFFFFF';
const TOTAL_FILL = 'FFE8EEF5';
const BORDER_COLOR = 'FFD0D7DE';
const LINK_COLOR = 'FF0563C1';
const MINUTES_PER_DAY = 1440;

const TONES: Record<XlsxTone, { fill: string; font: string }> = {
  success: { fill: 'FFE6F4EA', font: 'FF1E6B3A' },
  danger: { fill: 'FFFDE7E9', font: 'FFB3261E' },
  warning: { fill: 'FFFFF4D6', font: 'FF8A5A00' },
  muted: { fill: 'FFF3F4F6', font: 'FF8A9099' },
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: BORDER_COLOR } },
  left: { style: 'thin', color: { argb: BORDER_COLOR } },
  bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
  right: { style: 'thin', color: { argb: BORDER_COLOR } },
};

@Injectable()
export class ExcelJsXlsxWriterAdapter implements XlsxWriterPort {
  async write(document: XlsxDocument): Promise<GeneratedXlsx> {
    const workbook = new ExcelJS.Workbook();

    workbook.creator = 'NOVA Sistemas';

    workbook.created = new Date();

    const usedNames = new Set<string>();

    for (const sheetDefinition of document.sheets) {
      const worksheet = workbook.addWorksheet(
        this.safeSheetName(sheetDefinition.name, usedNames),
      );

      this.writeSheet(worksheet, sheetDefinition, document.timezone);
    }

    const result = await workbook.xlsx.writeBuffer();

    return {
      filename: document.filename,

      mimeType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',

      buffer: Buffer.from(result),
    };
  }

  // =====================================================
  // HOJA
  // =====================================================

  private writeSheet(
    worksheet: ExcelJS.Worksheet,
    sheet: XlsxSheet,
    timezone?: string,
  ): void {
    let currentRow = 1;

    if (sheet.title) {
      const titleCell = worksheet.getCell(currentRow, 1);

      titleCell.value = sheet.title;

      titleCell.font = { bold: true, size: 16 };

      currentRow += 2;
    }

    // Con una sola tabla la hoja se puede filtrar y se congela su cabecera;
    // con varias, cada una va apilada y no hay un único encabezado que fijar.
    const singleTable = sheet.tables.length === 1;

    let headerRowIndex = 0;

    for (const table of sheet.tables) {
      if (table.title) {
        const tableTitle = worksheet.getCell(currentRow, 1);

        tableTitle.value = table.title;

        tableTitle.font = { bold: true, size: 12 };

        currentRow += 1;
      }

      headerRowIndex = currentRow;

      currentRow = this.writeTable(worksheet, table, currentRow, timezone);

      currentRow += 2;
    }

    if (singleTable) {
      const table = sheet.tables[0];

      const lastDataRow = headerRowIndex + table.rows.length;

      if (table.headers.length > 0 && table.rows.length > 0) {
        worksheet.autoFilter = {
          from: { row: headerRowIndex, column: 1 },
          to: { row: lastDataRow, column: table.headers.length },
        };
      }

      worksheet.views = [{ state: 'frozen', ySplit: headerRowIndex }];

      worksheet.pageSetup.printTitlesRow = `${headerRowIndex}:${headerRowIndex}`;
    } else if (sheet.title) {
      worksheet.views = [{ state: 'frozen', ySplit: 1 }];
    }

    worksheet.pageSetup.orientation = 'landscape';

    worksheet.pageSetup.fitToPage = true;

    worksheet.pageSetup.fitToWidth = 1;

    worksheet.pageSetup.fitToHeight = 0;
  }

  /** Escribe una tabla desde `startRow` y devuelve la siguiente fila libre. */
  private writeTable(
    worksheet: ExcelJS.Worksheet,
    table: XlsxTable,
    startRow: number,
    timezone?: string,
  ): number {
    let currentRow = startRow;

    // CABECERA

    const headerRow = worksheet.getRow(currentRow);

    headerRow.height = 22;

    table.headers.forEach((header, index) => {
      const cell = headerRow.getCell(index + 1);

      cell.value = header;

      cell.font = { bold: true, color: { argb: HEADER_FONT } };

      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: HEADER_FILL },
      };

      cell.border = THIN_BORDER;

      cell.alignment = {
        vertical: 'middle',
        horizontal: 'center',
        wrapText: true,
      };
    });

    currentRow += 1;

    const firstDataRow = currentRow;

    // DATOS

    for (const [rowIndex, row] of table.rows.entries()) {
      const worksheetRow = worksheet.getRow(currentRow);

      row.forEach((value, index) => {
        const cell = worksheetRow.getCell(index + 1);

        const format = table.columnFormats?.[index];

        this.writeCell(cell, value, format, timezone);

        cell.border = THIN_BORDER;

        if (format) {
          cell.numFmt = this.resolveNumberFormat(format);
        }

        const tone = table.tones?.[rowIndex]?.[index];

        if (tone) {
          const palette = TONES[tone];

          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: palette.fill },
          };

          cell.font = { color: { argb: palette.font }, bold: tone !== 'muted' };

          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        }
      });

      currentRow += 1;
    }

    // TOTALES

    if (table.totals && table.rows.length > 0) {
      currentRow = this.writeTotals(
        worksheet,
        table,
        currentRow,
        firstDataRow,
      );
    }

    // ANCHOS

    table.widths?.forEach((width, index) => {
      const column = worksheet.getColumn(index + 1);

      column.width = Math.max(column.width ?? 0, width);
    });

    return currentRow;
  }

  private writeTotals(
    worksheet: ExcelJS.Worksheet,
    table: XlsxTable,
    totalRowIndex: number,
    firstDataRow: number,
  ): number {
    const lastDataRow = totalRowIndex - 1;

    const totalRow = worksheet.getRow(totalRowIndex);

    table.headers.forEach((_, index) => {
      const cell = totalRow.getCell(index + 1);

      const format = table.columnFormats?.[index];

      cell.font = { bold: true };

      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: TOTAL_FILL },
      };

      cell.border = THIN_BORDER;

      if (index === 0) {
        cell.value = 'Total';
      }

      if (table.totals?.[index] === 'sum') {
        const letter = worksheet.getColumn(index + 1).letter;

        cell.value = {
          formula: `SUBTOTAL(109,${letter}${firstDataRow}:${letter}${lastDataRow})`,
          result: this.sumColumn(table, index, format),
        };

        if (format) {
          cell.numFmt = this.resolveNumberFormat(format);
        }
      }
    });

    return totalRowIndex + 1;
  }

  /** Resultado precalculado, para visores que no recalculan la fórmula. */
  private sumColumn(
    table: XlsxTable,
    index: number,
    format: XlsxColumnFormat | null | undefined,
  ): number {
    let sum = 0;

    for (const row of table.rows) {
      const value = row[index];

      if (typeof value === 'number' && Number.isFinite(value)) {
        sum += value;
      }
    }

    return format === 'duration' ? sum / MINUTES_PER_DAY : sum;
  }

  // =====================================================
  // CELDAS
  // =====================================================

  private writeCell(
    cell: ExcelJS.Cell,
    value: XlsxCellValue,
    format: XlsxColumnFormat | null | undefined,
    timezone?: string,
  ): void {
    if (this.isHyperlink(value)) {
      cell.value = { text: value.text, hyperlink: value.url };

      cell.font = { color: { argb: LINK_COLOR }, underline: true };

      return;
    }

    if (format === 'duration' && typeof value === 'number') {
      cell.value = value / MINUTES_PER_DAY;

      return;
    }

    if (
      value instanceof Date &&
      timezone &&
      (format === 'date' || format === 'datetime')
    ) {
      cell.value = this.toExcelWallClockDate(value, timezone, format);

      return;
    }

    cell.value = value as ExcelJS.CellValue;
  }

  private isHyperlink(value: XlsxCellValue): value is XlsxHyperlink {
    return (
      typeof value === 'object' &&
      value !== null &&
      !(value instanceof Date) &&
      'url' in value
    );
  }

  // =====================================================
  // NOMBRES DE HOJA
  // =====================================================

  /** Excel limita el nombre a 31 caracteres, sin `\ / * ? : [ ]` y sin repetirse. */
  private safeSheetName(name: string, used: Set<string>): string {
    const base =
      name
        .replace(/[\\/*?:[\]]/g, '-')
        .trim()
        .slice(0, 31) || 'Hoja';

    let candidate = base;

    let counter = 2;

    while (used.has(candidate.toLowerCase())) {
      const suffix = ` (${counter})`;

      candidate = base.slice(0, 31 - suffix.length) + suffix;

      counter += 1;
    }

    used.add(candidate.toLowerCase());

    return candidate;
  }

  // =====================================================
  // FORMATOS NATIVOS EXCEL
  // =====================================================

  private resolveNumberFormat(format: XlsxColumnFormat): string {
    switch (format) {
      case 'text':
        return '@';

      case 'integer':
        return '#,##0';

      case 'decimal':
        return '#,##0.00';

      case 'currency_gtq':
        return '"Q" #,##0.00';

      case 'percentage':
        return '0.00%';

      case 'date':
        return 'dd/mm/yyyy';

      case 'datetime':
        return 'dd/mm/yyyy hh:mm';

      case 'duration':
        return '[h]:mm';

      default:
        return 'General';
    }
  }

  /**
   * Excel almacena fechas como valores sin timezone.
   *
   * Por ejemplo:
   *
   * 10:00 America/Guatemala
   * =
   * 16:00 UTC
   *
   * Si pasamos el Date original directamente,
   * Excel termina mostrando 16:00.
   *
   * Este método conserva los componentes visuales
   * de Guatemala dentro del serial de Excel.
   */
  private toExcelWallClockDate(
    value: Date,
    timezone: string,
    format: 'date' | 'datetime',
  ): Date {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,

      year: 'numeric',

      month: '2-digit',

      day: '2-digit',

      hour: '2-digit',

      minute: '2-digit',

      second: '2-digit',

      hourCycle: 'h23',
    });

    const parts = formatter.formatToParts(value);

    const getPart = (type: Intl.DateTimeFormatPartTypes): number => {
      const part = parts.find((item) => item.type === type);

      if (!part) {
        throw new Error(
          `No fue posible resolver ${type} para timezone ${timezone}.`,
        );
      }

      return Number(part.value);
    };

    const year = getPart('year');

    const month = getPart('month');

    const day = getPart('day');

    /**
     * Para campos exclusivamente de fecha
     * eliminamos cualquier componente horario.
     */
    if (format === 'date') {
      return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
    }

    const hour = getPart('hour');

    const minute = getPart('minute');

    const second = getPart('second');

    return new Date(Date.UTC(year, month - 1, day, hour, minute, second, 0));
  }
}
