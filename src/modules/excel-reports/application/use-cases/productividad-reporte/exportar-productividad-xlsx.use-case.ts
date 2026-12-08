import { Inject, Injectable } from '@nestjs/common';

import { ProductividadReporteXlsxMapper } from '../../../common/productividad-reporte/productividad-reporte-xlsx.mapper';

import type { ProductividadReporteFilters } from '../../../domain/filters/productividad-reporte/productividad-reporte-filters';

import {
  GeneratedXlsx,
  XLSX_WRITER_PORT,
  XlsxWriterPort,
} from '../../../domain/ports/xlsx-writer.port';

import { ObtenerReporteProductividadDataUseCase } from './obtener-reporte-productividad-data.use-case';

@Injectable()
export class ExportarProductividadXlsxUseCase {
  constructor(
    private readonly obtenerReporteProductividadData: ObtenerReporteProductividadDataUseCase,

    @Inject(XLSX_WRITER_PORT)
    private readonly xlsxWriter: XlsxWriterPort,
  ) {}

  async execute(filters: ProductividadReporteFilters): Promise<GeneratedXlsx> {
    const data = await this.obtenerReporteProductividadData.execute(filters);

    return this.xlsxWriter.write(
      ProductividadReporteXlsxMapper.toDocument(data),
    );
  }
}
