import { Inject, Injectable } from '@nestjs/common';

import { CobranzaReporteXlsxMapper } from '../../../common/cobranza-reporte/cobranza-reporte-xlsx.mapper';

import { CobranzaReporteFilters } from '../../../domain/filters/cobranza-reporte/cobranza-reporte-filters';

import {
  GeneratedXlsx,
  XLSX_WRITER_PORT,
  XlsxWriterPort,
} from '../../../domain/ports/xlsx-writer.port';

import { ObtenerReporteCobranzaDataUseCase } from './obtener-reporte-cobranza-data.use-case';

@Injectable()
export class ExportarCobranzaXlsxUseCase {
  constructor(
    private readonly obtenerReporteCobranzaData: ObtenerReporteCobranzaDataUseCase,

    @Inject(XLSX_WRITER_PORT)
    private readonly xlsxWriter: XlsxWriterPort,
  ) {}

  async execute(filters: CobranzaReporteFilters): Promise<GeneratedXlsx> {
    const data = await this.obtenerReporteCobranzaData.execute(filters);

    return this.xlsxWriter.write(CobranzaReporteXlsxMapper.toDocument(data));
  }
}
