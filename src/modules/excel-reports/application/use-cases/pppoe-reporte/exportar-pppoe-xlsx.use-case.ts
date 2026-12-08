import { Inject, Injectable } from '@nestjs/common';

import { PppoeReporteXlsxMapper } from '../../../common/pppoe-reporte/pppoe-reporte-xlsx.mapper';

import type { PppoeReporteFilters } from '../../../domain/filters/pppoe-reporte/pppoe-reporte-filters';

import {
  GeneratedXlsx,
  XLSX_WRITER_PORT,
  XlsxWriterPort,
} from '../../../domain/ports/xlsx-writer.port';

import { ObtenerReportePppoeDataUseCase } from './obtener-reporte-pppoe-data.use-case';

@Injectable()
export class ExportarPppoeXlsxUseCase {
  constructor(
    private readonly obtenerReportePppoeData: ObtenerReportePppoeDataUseCase,

    @Inject(XLSX_WRITER_PORT)
    private readonly xlsxWriter: XlsxWriterPort,
  ) {}

  async execute(filters: PppoeReporteFilters): Promise<GeneratedXlsx> {
    const data = await this.obtenerReportePppoeData.execute(filters);

    return this.xlsxWriter.write(PppoeReporteXlsxMapper.toDocument(data));
  }
}
