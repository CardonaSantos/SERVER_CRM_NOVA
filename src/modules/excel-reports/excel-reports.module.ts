import { Module } from '@nestjs/common';

import { PrismaModule } from 'src/prisma/prisma.module';

import { CLIENTE_REPORTE_QUERY_PORT } from './domain/ports/cliente-reportes/cliente-reporte-query.port';

import { FACTURACION_REPORTE_QUERY_PORT } from './domain/ports/facturacion-reportes/facturacion-reporte-query.port';

import { TICKET_REPORTE_QUERY_PORT } from './domain/ports/ticket-reportes/ticket-reporte-query.port';

import { XLSX_WRITER_PORT } from './domain/ports/xlsx-writer.port';

import { ExcelReportsController } from './presentation/controllers/cliente-report/excel-reports.controller';

import { ObtenerReporteClientesDataUseCase } from './application/use-cases/cliente-reportes/obtener-reporte-clientes-data.use-case';

import { ExportarClientesXlsxUseCase } from './application/use-cases/cliente-reportes/exportar-clientes-xlsx.use-case';

import { ClienteReportePrismaQuery } from './infra/prisma/cliente-report/cliente-reporte-prisma.query';

import { ObtenerReporteTicketsDataUseCase } from './application/use-cases/ticket-reportes/obtener-reporte-tickets-data.use-case';

import { ExportarTicketsXlsxUseCase } from './application/use-cases/ticket-reportes/exportar-tickets-xlsx.use-case';

import { TicketReportePrismaQuery } from './infra/prisma/ticket-report/ticket-reporte-prisma.query';

import { FacturacionReportePrismaQuery } from './infra/prisma/facturacion-report/facturacion-reporte-prisma.query';

import { ObtenerReporteCobranzaDataUseCase } from './application/use-cases/cobranza-reporte/obtener-reporte-cobranza-data.use-case';
import { ExportarCobranzaXlsxUseCase } from './application/use-cases/cobranza-reporte/exportar-cobranza-xlsx.use-case';

import { MOROSIDAD_REPORTE_QUERY_PORT } from './domain/ports/morosidad-reportes/morosidad-reporte-query.port';
import { MorosidadReportePrismaQuery } from './infra/prisma/morosidad-report/morosidad-reporte-prisma.query';
import { ObtenerReporteMorosidadDataUseCase } from './application/use-cases/morosidad-reporte/obtener-reporte-morosidad-data.use-case';
import { ExportarMorosidadXlsxUseCase } from './application/use-cases/morosidad-reporte/exportar-morosidad-xlsx.use-case';

import { INGRESOS_PLAN_REPORTE_QUERY_PORT } from './domain/ports/ingresos-plan-reportes/ingresos-plan-reporte-query.port';
import { IngresosPlanReportePrismaQuery } from './infra/prisma/ingresos-plan-report/ingresos-plan-reporte-prisma.query';
import { ObtenerReporteIngresosPlanDataUseCase } from './application/use-cases/ingresos-plan-reporte/obtener-reporte-ingresos-plan-data.use-case';
import { ExportarIngresosPlanXlsxUseCase } from './application/use-cases/ingresos-plan-reporte/exportar-ingresos-plan-xlsx.use-case';

import { MATRIZ_PAGOS_REPORTE_QUERY_PORT } from './domain/ports/matriz-pagos-reportes/matriz-pagos-reporte-query.port';
import { MatrizPagosReportePrismaQuery } from './infra/prisma/matriz-pagos-report/matriz-pagos-reporte-prisma.query';
import { ObtenerReporteMatrizPagosDataUseCase } from './application/use-cases/matriz-pagos-reporte/obtener-reporte-matriz-pagos-data.use-case';
import { ExportarMatrizPagosXlsxUseCase } from './application/use-cases/matriz-pagos-reporte/exportar-matriz-pagos-xlsx.use-case';

import { PPPOE_REPORTE_QUERY_PORT } from './domain/ports/pppoe-reportes/pppoe-reporte-query.port';
import { PppoeReportePrismaQuery } from './infra/prisma/pppoe-report/pppoe-reporte-prisma.query';
import { ObtenerReportePppoeDataUseCase } from './application/use-cases/pppoe-reporte/obtener-reporte-pppoe-data.use-case';
import { ExportarPppoeXlsxUseCase } from './application/use-cases/pppoe-reporte/exportar-pppoe-xlsx.use-case';

import { PRODUCTIVIDAD_REPORTE_QUERY_PORT } from './domain/ports/productividad-reportes/productividad-reporte-query.port';
import { ProductividadReportePrismaQuery } from './infra/prisma/productividad-report/productividad-reporte-prisma.query';
import { ObtenerReporteProductividadDataUseCase } from './application/use-cases/productividad-reporte/obtener-reporte-productividad-data.use-case';
import { ExportarProductividadXlsxUseCase } from './application/use-cases/productividad-reporte/exportar-productividad-xlsx.use-case';

import { ExcelJsXlsxWriterAdapter } from './infra/xlsx/exceljs-xlsx-writer.adapter';
import { ObtenerReporteFacturacionDataUseCase } from './application/use-cases/facturacion-reporte/obtener-reporte-facturacion-data.use-case';
import { ExportarFacturacionXlsxUseCase } from './application/use-cases/facturacion-reporte/exportar-facturacion-xlsx.use-case';

@Module({
  imports: [PrismaModule],

  controllers: [ExcelReportsController],

  providers: [
    // CLIENTES

    ObtenerReporteClientesDataUseCase,

    ExportarClientesXlsxUseCase,

    {
      provide: CLIENTE_REPORTE_QUERY_PORT,

      useClass: ClienteReportePrismaQuery,
    },

    // TICKETS

    ObtenerReporteTicketsDataUseCase,

    ExportarTicketsXlsxUseCase,

    {
      provide: TICKET_REPORTE_QUERY_PORT,

      useClass: TicketReportePrismaQuery,
    },

    // FACTURACIÓN

    ObtenerReporteFacturacionDataUseCase,

    ExportarFacturacionXlsxUseCase,

    {
      provide: FACTURACION_REPORTE_QUERY_PORT,

      useClass: FacturacionReportePrismaQuery,
    },

    // COBRANZA (usa la consulta de pagos de facturación)

    ObtenerReporteCobranzaDataUseCase,

    ExportarCobranzaXlsxUseCase,

    // MOROSIDAD Y CORTE

    ObtenerReporteMorosidadDataUseCase,

    ExportarMorosidadXlsxUseCase,

    {
      provide: MOROSIDAD_REPORTE_QUERY_PORT,

      useClass: MorosidadReportePrismaQuery,
    },

    // INGRESOS POR PLAN

    ObtenerReporteIngresosPlanDataUseCase,

    ExportarIngresosPlanXlsxUseCase,

    {
      provide: INGRESOS_PLAN_REPORTE_QUERY_PORT,

      useClass: IngresosPlanReportePrismaQuery,
    },

    // MATRIZ DE PAGOS

    ObtenerReporteMatrizPagosDataUseCase,

    ExportarMatrizPagosXlsxUseCase,

    {
      provide: MATRIZ_PAGOS_REPORTE_QUERY_PORT,

      useClass: MatrizPagosReportePrismaQuery,
    },

    // CLIENTES Y ACCESO PPPOE

    ObtenerReportePppoeDataUseCase,

    ExportarPppoeXlsxUseCase,

    {
      provide: PPPOE_REPORTE_QUERY_PORT,

      useClass: PppoeReportePrismaQuery,
    },

    // PRODUCTIVIDAD TÉCNICA

    ObtenerReporteProductividadDataUseCase,

    ExportarProductividadXlsxUseCase,

    {
      provide: PRODUCTIVIDAD_REPORTE_QUERY_PORT,

      useClass: ProductividadReportePrismaQuery,
    },

    // XLSX

    {
      provide: XLSX_WRITER_PORT,

      useClass: ExcelJsXlsxWriterAdapter,
    },
  ],
})
export class ExcelReportsModule {}
