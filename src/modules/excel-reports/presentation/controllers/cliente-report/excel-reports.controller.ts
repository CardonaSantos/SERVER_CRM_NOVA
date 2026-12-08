import { Controller, Get, Query, StreamableFile } from '@nestjs/common';

import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_OFICINA } from 'src/auth/roles/grupos-roles';

import { dayjs } from 'src/Utils/dayjs.config';

import { ExportarClientesReporteDto } from '../../../application/dto/clientes-report/clientes-dto.dto';

import { ExportarTicketsReporteDto } from '../../../application/dto/ticket-report/tickets-dto.dto';

import { ExportarClientesXlsxUseCase } from '../../../application/use-cases/cliente-reportes/exportar-clientes-xlsx.use-case';

import { ExportarTicketsXlsxUseCase } from '../../../application/use-cases/ticket-reportes/exportar-tickets-xlsx.use-case';

import { ClienteReporteFilters } from '../../../domain/filters/cliente-reporte/clientes-query-filters';

import { FacturacionReporteFilters } from '../../../domain/filters/facturacion-reporte/facturacion-reporte-filters';

import { TicketReporteFilters } from '../../../domain/filters/ticket-reporte/tickets-query-filters';
import { ExportarFacturacionXlsxUseCase } from 'src/modules/excel-reports/application/use-cases/facturacion-reporte/exportar-facturacion-xlsx.use-case';
import { ExportarFacturacionReporteDto } from 'src/modules/excel-reports/application/dto/facturacion-reporte/facturacion-reporte.dto';
import { ExportarCobranzaReporteDto } from '../../../application/dto/cobranza-reporte/cobranza-reporte.dto';
import { ExportarCobranzaXlsxUseCase } from '../../../application/use-cases/cobranza-reporte/exportar-cobranza-xlsx.use-case';
import { resolverRangoCobranza } from '../../../application/factory/cobranza-report/cobranza-reporte-rango.factory';
import { CobranzaReporteFilters } from '../../../domain/filters/cobranza-reporte/cobranza-reporte-filters';

import { ExportarMorosidadReporteDto } from '../../../application/dto/morosidad-reporte/morosidad-reporte.dto';
import { ExportarMorosidadXlsxUseCase } from '../../../application/use-cases/morosidad-reporte/exportar-morosidad-xlsx.use-case';
import { fechaCorteDeHoy } from '../../../application/use-cases/morosidad-reporte/obtener-reporte-morosidad-data.use-case';
import { MorosidadReporteFilters } from '../../../domain/filters/morosidad-reporte/morosidad-reporte-filters';

import { ExportarIngresosPlanReporteDto } from '../../../application/dto/ingresos-plan-reporte/ingresos-plan-reporte.dto';
import { resolverPeriodosIngresos } from '../../../application/factory/ingresos-plan-report/ingresos-plan-periodos.factory';
import { ExportarIngresosPlanXlsxUseCase } from '../../../application/use-cases/ingresos-plan-reporte/exportar-ingresos-plan-xlsx.use-case';

import { ExportarMatrizPagosReporteDto } from '../../../application/dto/matriz-pagos-reporte/matriz-pagos-reporte.dto';
import { resolverPeriodosMatriz } from '../../../application/factory/matriz-pagos-report/matriz-pagos-periodos.factory';
import { ExportarMatrizPagosXlsxUseCase } from '../../../application/use-cases/matriz-pagos-reporte/exportar-matriz-pagos-xlsx.use-case';

import { ExportarPppoeReporteDto } from '../../../application/dto/pppoe-reporte/pppoe-reporte.dto';
import { ExportarPppoeXlsxUseCase } from '../../../application/use-cases/pppoe-reporte/exportar-pppoe-xlsx.use-case';

import { ExportarProductividadReporteDto } from '../../../application/dto/productividad-reporte/productividad-reporte.dto';
import { resolverRangoDias } from '../../../application/factory/productividad-report/rango-dias.factory';
import { ExportarProductividadXlsxUseCase } from '../../../application/use-cases/productividad-reporte/exportar-productividad-xlsx.use-case';

/** Exportan datos personales y de cobro de toda la empresa: el técnico, la tienda y el cobrador no. */
@Roles(...ROLES_OFICINA)
@Controller('excel-reports')
export class ExcelReportsController {
  constructor(
    private readonly exportarClientesXlsx: ExportarClientesXlsxUseCase,

    private readonly exportarTicketsXlsx: ExportarTicketsXlsxUseCase,

    private readonly exportarFacturacionXlsx: ExportarFacturacionXlsxUseCase,

    private readonly exportarCobranzaXlsx: ExportarCobranzaXlsxUseCase,

    private readonly exportarMorosidadXlsx: ExportarMorosidadXlsxUseCase,

    private readonly exportarIngresosPlanXlsx: ExportarIngresosPlanXlsxUseCase,

    private readonly exportarMatrizPagosXlsx: ExportarMatrizPagosXlsxUseCase,

    private readonly exportarPppoeXlsx: ExportarPppoeXlsxUseCase,

    private readonly exportarProductividadXlsx: ExportarProductividadXlsxUseCase,
  ) {}

  // =====================================================
  // CLIENTES
  // =====================================================

  @Get('clientes')
  async exportarClientes(
    @Query()
    dto: ExportarClientesReporteDto,
  ): Promise<StreamableFile> {
    const filters = this.toClienteFilters(dto);

    const file = await this.exportarClientesXlsx.execute(filters);

    return new StreamableFile(file.buffer, {
      type: file.mimeType,

      disposition: `attachment; filename="${this.buildClienteFilename()}"`,
    });
  }

  // =====================================================
  // TICKETS
  // =====================================================

  @Get('tickets')
  async exportarTickets(
    @Query()
    dto: ExportarTicketsReporteDto,
  ): Promise<StreamableFile> {
    const filters = this.toTicketFilters(dto);

    const file = await this.exportarTicketsXlsx.execute(filters);

    return new StreamableFile(file.buffer, {
      type: file.mimeType,

      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  // =====================================================
  // FACTURACIÓN
  // =====================================================

  @Get('facturacion')
  async exportarFacturacion(
    @Query()
    dto: ExportarFacturacionReporteDto,
  ): Promise<StreamableFile> {
    const filters = this.toFacturacionFilters(dto);

    const file = await this.exportarFacturacionXlsx.execute(filters);

    return new StreamableFile(file.buffer, {
      type: file.mimeType,

      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  // =====================================================
  // COBRANZA Y CUADRE DE CAJA
  // =====================================================

  @Get('cobranza')
  async exportarCobranza(
    @Query()
    dto: ExportarCobranzaReporteDto,
  ): Promise<StreamableFile> {
    const filters = this.toCobranzaFilters(dto);

    const file = await this.exportarCobranzaXlsx.execute(filters);

    return new StreamableFile(file.buffer, {
      type: file.mimeType,

      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  // =====================================================
  // MOROSIDAD Y CORTE
  // =====================================================

  @Get('morosidad')
  async exportarMorosidad(
    @Query()
    dto: ExportarMorosidadReporteDto,
  ): Promise<StreamableFile> {
    const filters: MorosidadReporteFilters = {
      fechaCorte: fechaCorteDeHoy(),

      zonaIds: dto.zonaIds ?? [],

      sectorIds: dto.sectorIds ?? [],

      estadosCobranza: dto.estadosCobranza ?? [],

      diasAtrasoMinimo: dto.diasAtrasoMinimo ?? 0,
    };

    const file = await this.exportarMorosidadXlsx.execute(filters);

    return new StreamableFile(file.buffer, {
      type: file.mimeType,

      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  // =====================================================
  // INGRESOS POR PLAN
  // =====================================================

  @Get('ingresos-por-plan')
  async exportarIngresosPlan(
    @Query()
    dto: ExportarIngresosPlanReporteDto,
  ): Promise<StreamableFile> {
    const file = await this.exportarIngresosPlanXlsx.execute({
      periodos: resolverPeriodosIngresos(dto.periodoDesde, dto.periodoHasta),

      planIds: dto.planIds ?? [],

      zonaIds: dto.zonaIds ?? [],
    });

    return new StreamableFile(file.buffer, {
      type: file.mimeType,

      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  // =====================================================
  // MATRIZ DE PAGOS
  // =====================================================

  @Get('matriz-pagos')
  async exportarMatrizPagos(
    @Query()
    dto: ExportarMatrizPagosReporteDto,
  ): Promise<StreamableFile> {
    const file = await this.exportarMatrizPagosXlsx.execute({
      periodos: resolverPeriodosMatriz(dto.periodoDesde, dto.periodoHasta),

      fechaCorte: fechaCorteDeHoy(),

      zonaIds: dto.zonaIds ?? [],

      sectorIds: dto.sectorIds ?? [],

      clienteIds: dto.clienteIds ?? [],

      soloConDeuda: dto.soloConDeuda ?? false,
    });

    return new StreamableFile(file.buffer, {
      type: file.mimeType,

      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  // =====================================================
  // CLIENTES Y ACCESO PPPOE
  // =====================================================

  @Get('clientes-pppoe')
  async exportarClientesPppoe(
    @Query()
    dto: ExportarPppoeReporteDto,
  ): Promise<StreamableFile> {
    const file = await this.exportarPppoeXlsx.execute({
      ahora: new Date(),

      zonaIds: dto.zonaIds ?? [],

      sectorIds: dto.sectorIds ?? [],

      estadosCliente: dto.estadosCliente ?? [],
    });

    return new StreamableFile(file.buffer, {
      type: file.mimeType,

      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  // =====================================================
  // PRODUCTIVIDAD TÉCNICA
  // =====================================================

  @Get('productividad-tecnica')
  async exportarProductividad(
    @Query()
    dto: ExportarProductividadReporteDto,
  ): Promise<StreamableFile> {
    const file = await this.exportarProductividadXlsx.execute({
      ...resolverRangoDias(dto.fechaDesde, dto.fechaHasta),

      tecnicoIds: dto.tecnicoIds ?? [],
    });

    return new StreamableFile(file.buffer, {
      type: file.mimeType,

      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  // =====================================================
  // CLIENT FILTERS
  // =====================================================

  private toClienteFilters(
    dto: ExportarClientesReporteDto,
  ): ClienteReporteFilters {
    return {
      search: dto.search,

      estado: dto.estado,

      estadoCobranza: dto.estadoCobranza,

      servicioInternetId: dto.servicioInternetId,

      sectorId: dto.sectorId,

      municipioId: dto.municipioId,

      departamentoId: dto.departamentoId,

      fechaCreadoDesde: dto.fechaCreadoDesde
        ? new Date(dto.fechaCreadoDesde)
        : undefined,

      fechaCreadoHasta: dto.fechaCreadoHasta
        ? new Date(dto.fechaCreadoHasta)
        : undefined,

      incluirEliminados: dto.incluirEliminados,
    };
  }

  // =====================================================
  // TICKET FILTERS
  // =====================================================

  private toTicketFilters(
    dto: ExportarTicketsReporteDto,
  ): TicketReporteFilters {
    return {
      fechaDesde: this.toGuatemalaCalendarDate(dto.fechaDesde),

      fechaHasta: this.toGuatemalaCalendarDate(dto.fechaHasta),

      agrupacion: dto.agrupacion,

      modoFecha: dto.modoFecha,

      estados: dto.estados,

      prioridades: dto.prioridades,

      etiquetaIds: dto.etiquetaIds,

      tecnicoIds: dto.tecnicoIds,

      clienteId: dto.clienteId,
    };
  }

  // =====================================================
  // COBRANZA FILTERS
  // =====================================================

  private toCobranzaFilters(
    dto: ExportarCobranzaReporteDto,
  ): CobranzaReporteFilters {
    return {
      ...resolverRangoCobranza(dto.fechaDesde, dto.fechaHasta),

      metodosPago: dto.metodosPago ?? [],

      origenesPago: dto.origenesPago ?? [],

      cobradorIds: dto.cobradorIds ?? [],

      rutaIds: dto.rutaIds ?? [],

      zonaIds: dto.zonaIds ?? [],
    };
  }

  // =====================================================
  // FACTURACIÓN FILTERS
  // =====================================================

  private toFacturacionFilters(
    dto: ExportarFacturacionReporteDto,
  ): FacturacionReporteFilters {
    return {
      periodoDesde: dto.periodoDesde,

      periodoHasta: dto.periodoHasta,

      mesesProyeccion: dto.mesesProyeccion,

      estadosFactura: dto.estadosFactura,

      zonaIds: dto.zonaIds,

      creadorIds: dto.creadorIds,

      clienteId: dto.clienteId,

      metodosPago: dto.metodosPago,

      origenesPago: dto.origenesPago,

      cobradorIds: dto.cobradorIds,

      rutaIds: dto.rutaIds,
    };
  }

  // =====================================================
  // HELPERS
  // =====================================================

  private toGuatemalaCalendarDate(value?: string): Date | undefined {
    if (!value) {
      return undefined;
    }

    return dayjs.tz(value).startOf('day').toDate();
  }

  private buildClienteFilename(): string {
    const now = new Date();

    const timestamp = now.toISOString().replace(/[:.]/g, '-').replace('Z', '');

    return `reporte-clientes-${timestamp}.xlsx`;
  }
}
