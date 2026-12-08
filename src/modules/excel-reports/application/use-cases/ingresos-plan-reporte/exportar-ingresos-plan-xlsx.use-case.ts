import { Inject, Injectable } from '@nestjs/common';

import { IngresosPlanReporteXlsxMapper } from '../../../common/ingresos-plan-reporte/ingresos-plan-reporte-xlsx.mapper';

import type { IngresosPlanReporteFilters } from '../../../domain/filters/ingresos-plan-reporte/ingresos-plan-reporte-filters';

import {
  GeneratedXlsx,
  XLSX_WRITER_PORT,
  XlsxWriterPort,
} from '../../../domain/ports/xlsx-writer.port';

import { ObtenerReporteIngresosPlanDataUseCase } from './obtener-reporte-ingresos-plan-data.use-case';

@Injectable()
export class ExportarIngresosPlanXlsxUseCase {
  constructor(
    private readonly obtenerReporteIngresosPlanData: ObtenerReporteIngresosPlanDataUseCase,

    @Inject(XLSX_WRITER_PORT)
    private readonly xlsxWriter: XlsxWriterPort,
  ) {}

  async execute(filters: IngresosPlanReporteFilters): Promise<GeneratedXlsx> {
    const data = await this.obtenerReporteIngresosPlanData.execute(filters);

    return this.xlsxWriter.write(IngresosPlanReporteXlsxMapper.toDocument(data));
  }
}
