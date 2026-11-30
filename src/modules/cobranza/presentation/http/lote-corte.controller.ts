import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_SIN_TECNICO } from 'src/auth/roles/grupos-roles';
import { ListarLotesCorteUseCase } from '../../application/use-cases/listar-lotes-corte.use-case';
import { ObtenerLoteCorteUseCase } from '../../application/use-cases/obtener-lote-corte.use-case';
import { ListarLotesCorteQueryDto } from '../dto/listar-lotes-corte-query.dto';
import { LoteCortePresenter } from '../presenters/lote-corte.presenter';

/** Lotes de corte. Verlos: todos los roles menos el técnico (C29). */
@ApiTags('cobranza')
@Controller('cobranza/lotes-corte')
export class LoteCorteController {
  constructor(
    private readonly listar: ListarLotesCorteUseCase,
    private readonly obtener: ObtenerLoteCorteUseCase,
  ) {}

  @Get()
  @Roles(...ROLES_SIN_TECNICO)
  async listado(@Query() query: ListarLotesCorteQueryDto) {
    return LoteCortePresenter.listado(
      await this.listar.execute({
        page: query.page,
        limit: query.limit,
        sortBy: query.sortBy,
        sortDir: query.sortDir,
        estados: query.estados,
        modo: query.modo,
        zonaId: query.zonaId,
        desde: query.desde,
        hasta: query.hasta,
      }),
    );
  }

  /** Con sus renglones (un cliente cada uno) y su bitácora. */
  @Get(':id')
  @Roles(...ROLES_SIN_TECNICO)
  async detalle(@Param('id', ParseIntPipe) id: number) {
    return LoteCortePresenter.detalle(await this.obtener.execute(id));
  }
}
