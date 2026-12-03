import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_SIN_TECNICO } from 'src/auth/roles/grupos-roles';
import { ObtenerResueltosPorDiaUseCase } from '../../application/use-cases/obtener-resueltos-por-dia.use-case';
import { ObtenerResumenMetricasUseCase } from '../../application/use-cases/obtener-resumen-metricas.use-case';
import { MetricaMesQueryDto } from '../dto/metrica-mes-query.dto';
import { MetricaTicketPresenter } from '../presenters/metrica-ticket.presenter';

// Todos los roles menos el técnico.
@ApiTags('ticket-metrica')
@Roles(...ROLES_SIN_TECNICO)
@Controller('ticket-metrica')
export class TicketMetricaController {
  constructor(
    private readonly resumenMetricas: ObtenerResumenMetricasUseCase,
    private readonly resueltosPorDia: ObtenerResueltosPorDiaUseCase,
  ) {}

  @Get('resumen')
  async resumen(@Query() query: MetricaMesQueryDto) {
    return MetricaTicketPresenter.resumen(
      await this.resumenMetricas.execute({ mes: query.mes }),
    );
  }

  @Get('resueltos-por-dia')
  async porDia(@Query() query: MetricaMesQueryDto) {
    return MetricaTicketPresenter.porDia(
      await this.resueltosPorDia.execute({ mes: query.mes }),
    );
  }
}
