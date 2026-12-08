import { Inject, Injectable } from '@nestjs/common';

import { MatrizPagosReporteXlsxMapper } from '../../../common/matriz-pagos-reporte/matriz-pagos-reporte-xlsx.mapper';

import type { MatrizPagosReporteFilters } from '../../../domain/filters/matriz-pagos-reporte/matriz-pagos-reporte-filters';

import {
  GeneratedXlsx,
  XLSX_WRITER_PORT,
  XlsxWriterPort,
} from '../../../domain/ports/xlsx-writer.port';

import { ObtenerReporteMatrizPagosDataUseCase } from './obtener-reporte-matriz-pagos-data.use-case';

@Injectable()
export class ExportarMatrizPagosXlsxUseCase {
  constructor(
    private readonly obtenerReporteMatrizPagosData: ObtenerReporteMatrizPagosDataUseCase,

    @Inject(XLSX_WRITER_PORT)
    private readonly xlsxWriter: XlsxWriterPort,
  ) {}

  async execute(filters: MatrizPagosReporteFilters): Promise<GeneratedXlsx> {
    const data = await this.obtenerReporteMatrizPagosData.execute(filters);

    return this.xlsxWriter.write(MatrizPagosReporteXlsxMapper.toDocument(data));
  }
}
