import { Inject, Injectable } from '@nestjs/common';

import type { PppoeReporteFilters } from '../../../domain/filters/pppoe-reporte/pppoe-reporte-filters';

import {
  PPPOE_REPORTE_QUERY_PORT,
  PppoeReporteQueryPort,
} from '../../../domain/ports/pppoe-reportes/pppoe-reporte-query.port';

import type { PppoeReporteData } from '../../../domain/read-models/pppoe-reporte/pppoe-reporte-data';

import { PppoeReporteDataBuilder } from '../../builders/pppoe-reporte/pppoe-reporte-data.builder';

@Injectable()
export class ObtenerReportePppoeDataUseCase {
  constructor(
    @Inject(PPPOE_REPORTE_QUERY_PORT)
    private readonly query: PppoeReporteQueryPort,
  ) {}

  async execute(filters: PppoeReporteFilters): Promise<PppoeReporteData> {
    const [clientes, conCuentaActivaIndebida] = await Promise.all([
      this.query.findClientesParaRevision(filters),

      this.query.findClientesConCuentaActivaIndebida(filters),
    ]);

    return PppoeReporteDataBuilder.build({
      metadata: {
        generadoEn: filters.ahora,

        zonaIds: filters.zonaIds,

        sectorIds: filters.sectorIds,

        estadosCliente: filters.estadosCliente,
      },

      ahora: filters.ahora,

      clientes,

      conCuentaActivaIndebida,
    });
  }
}
