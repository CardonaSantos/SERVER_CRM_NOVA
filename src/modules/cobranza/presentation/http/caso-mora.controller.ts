import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Actor, ActorHttp } from 'src/auth/decoradores/actor.decorator';
import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_SIN_TECNICO } from 'src/auth/roles/grupos-roles';
import { CancelarCasoMoraUseCase } from '../../application/use-cases/cancelar-caso-mora.use-case';
import { ListarCasosMoraUseCase } from '../../application/use-cases/listar-casos-mora.use-case';
import { ObtenerCasoMoraUseCase } from '../../application/use-cases/obtener-caso-mora.use-case';
import { CancelarCasoMoraDto } from '../dto/cancelar-caso-mora.dto';
import { ListarCasosMoraQueryDto } from '../dto/listar-casos-mora-query.dto';
import { CasoMoraPresenter } from '../presenters/caso-mora.presenter';

/** Casos de mora: todos los roles menos el técnico (C29). */
@ApiTags('cobranza')
@Controller('cobranza/casos-mora')
export class CasoMoraController {
  constructor(
    private readonly listar: ListarCasosMoraUseCase,
    private readonly obtener: ObtenerCasoMoraUseCase,
    private readonly cancelar: CancelarCasoMoraUseCase,
  ) {}

  @Get()
  @Roles(...ROLES_SIN_TECNICO)
  async listado(@Query() query: ListarCasosMoraQueryDto) {
    return CasoMoraPresenter.listado(
      await this.listar.execute({
        page: query.page,
        limit: query.limit,
        search: query.search,
        sortBy: query.sortBy,
        sortDir: query.sortDir,
        estados: query.estados,
        zonaId: query.zonaId,
        clienteId: query.clienteId,
        simulados: query.simulados,
        desde: query.desde,
        hasta: query.hasta,
      }),
    );
  }

  @Get(':id')
  @Roles(...ROLES_SIN_TECNICO)
  async detalle(@Param('id', ParseIntPipe) id: number) {
    return CasoMoraPresenter.detalle(await this.obtener.execute(id));
  }

  /** Cancela un caso abierto; si sigue moroso, mañana se abre otro con aviso y gracia completos. */
  @Post(':id/cancelar')
  @HttpCode(200)
  @Roles(...ROLES_SIN_TECNICO)
  async cancelarCaso(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelarCasoMoraDto,
    @Actor() actor: ActorHttp,
  ) {
    return CasoMoraPresenter.detalle(
      await this.cancelar.execute({
        casoId: id,
        usuarioId: actor.usuarioId,
        motivo: dto.motivo,
      }),
    );
  }
}
