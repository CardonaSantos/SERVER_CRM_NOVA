import { Inject, Injectable } from '@nestjs/common';

import { MorosidadReporteXlsxMapper } from '../../../common/morosidad-reporte/morosidad-reporte-xlsx.mapper';

import type { MorosidadReporteFilters } from '../../../domain/filters/morosidad-reporte/morosidad-reporte-filters';

import {
  GeneratedXlsx,
  XLSX_WRITER_PORT,
  XlsxWriterPort,
} from '../../../domain/ports/xlsx-writer.port';

import { ObtenerReporteMorosidadDataUseCase } from './obtener-reporte-morosidad-data.use-case';

@Injectable()
export class ExportarMorosidadXlsxUseCase {
  constructor(
    private readonly obtenerReporteMorosidadData: ObtenerReporteMorosidadDataUseCase,

    @Inject(XLSX_WRITER_PORT)
    private readonly xlsxWriter: XlsxWriterPort,
  ) {}

  async execute(filters: MorosidadReporteFilters): Promise<GeneratedXlsx> {
    const data = await this.obtenerReporteMorosidadData.execute(filters);

    return this.xlsxWriter.write(MorosidadReporteXlsxMapper.toDocument(data));
  }
}
