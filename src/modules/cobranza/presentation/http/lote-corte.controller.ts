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
import { ContarLotesCorteUseCase } from '../../application/use-cases/contar-lotes-corte.use-case';
import { ContarLotesCorteQueryDto } from '../dto/contar-lotes-corte-query.dto';
import { ContadoresLotesResponseDto } from '../dto/lote-corte-response.dto';
import { Roles } from 'src/auth/decoradores/roles.decorator';
import { Actor, ActorHttp } from 'src/auth/decoradores/actor.decorator';
import { ROLES_COBRANZA } from 'src/auth/roles/grupos-roles';
import { OperacionSensible } from 'src/auth/step-up/operacion-sensible.decorator';
import { AprobarLoteCorteUseCase } from '../../application/use-cases/aprobar-lote-corte.use-case';
import { CancelarLoteCorteUseCase } from '../../application/use-cases/cancelar-lote-corte.use-case';
import { ExcluirRenglonCorteUseCase } from '../../application/use-cases/excluir-renglon-corte.use-case';
import { ReintentarRenglonCorteUseCase } from '../../application/use-cases/reintentar-renglon-corte.use-case';
import { ListarLotesCorteUseCase } from '../../application/use-cases/listar-lotes-corte.use-case';
import { ObtenerLoteCorteUseCase } from '../../application/use-cases/obtener-lote-corte.use-case';
import { ContrasenaLoteCorteDto } from '../dto/contrasena-lote-corte.dto';
import { ListarLotesCorteQueryDto } from '../dto/listar-lotes-corte-query.dto';
import { MotivoLoteCorteDto } from '../dto/motivo-lote-corte.dto';
import { LoteCortePresenter } from '../presenters/lote-corte.presenter';

/**
 * Lotes de corte: verlos y operarlos es de super admin, admin y coordinador
 * (C35). Aprobar y reintentar, que cortan, piden además la contraseña (C10).
 */
@ApiTags('cobranza')
@Controller('cobranza/lotes-corte')
export class LoteCorteController {
  constructor(
    private readonly listar: ListarLotesCorteUseCase,
    private readonly contar: ContarLotesCorteUseCase,
    private readonly obtener: ObtenerLoteCorteUseCase,
    private readonly aprobarLote: AprobarLoteCorteUseCase,
    private readonly cancelarLote: CancelarLoteCorteUseCase,
    private readonly excluirRenglon: ExcluirRenglonCorteUseCase,
    private readonly reintentarRenglon: ReintentarRenglonCorteUseCase,
  ) {}

  /** Lotes por estado y si el corte está encendido. */
  @Get('contadores')
  @Roles(...ROLES_COBRANZA)
  contadores(
    @Query() query: ContarLotesCorteQueryDto,
  ): Promise<ContadoresLotesResponseDto> {
    return this.contar.execute({
      modo: query.modo,
      zonaId: query.zonaId,
      desde: query.desde,
      hasta: query.hasta,
    });
  }

  @Get()
  @Roles(...ROLES_COBRANZA)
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
  @Roles(...ROLES_COBRANZA)
  async detalle(@Param('id', ParseIntPipe) id: number) {
    return LoteCortePresenter.detalle(await this.obtener.execute(id));
  }

  /** Autoriza el corte; lo ejecuta el siguiente repaso dentro de la ventana. */
  @Post(':id/aprobar')
  @HttpCode(200)
  @Roles(...ROLES_COBRANZA)
  @OperacionSensible()
  async aprobar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ContrasenaLoteCorteDto,
    @Actor() actor: ActorHttp,
  ) {
    return LoteCortePresenter.detalle(
      await this.aprobarLote.execute({
        loteId: id,
        usuarioId: actor.usuarioId,
        contrasenaActual: dto.contrasenaActual,
      }),
    );
  }

  @Post(':id/cancelar')
  @HttpCode(200)
  @Roles(...ROLES_COBRANZA)
  async cancelar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MotivoLoteCorteDto,
    @Actor() actor: ActorHttp,
  ) {
    return LoteCortePresenter.detalle(
      await this.cancelarLote.execute({
        loteId: id,
        usuarioId: actor.usuarioId,
        motivo: dto.motivo,
      }),
    );
  }

  @Post(':id/renglones/:renglonId/excluir')
  @HttpCode(200)
  @Roles(...ROLES_COBRANZA)
  async excluir(
    @Param('id', ParseIntPipe) id: number,
    @Param('renglonId', ParseIntPipe) renglonId: number,
    @Body() dto: MotivoLoteCorteDto,
    @Actor() actor: ActorHttp,
  ) {
    return LoteCortePresenter.detalle(
      await this.excluirRenglon.execute({
        loteId: id,
        renglonId,
        usuarioId: actor.usuarioId,
        motivo: dto.motivo,
      }),
    );
  }

  @Post(':id/renglones/:renglonId/reintentar')
  @HttpCode(200)
  @Roles(...ROLES_COBRANZA)
  @OperacionSensible()
  async reintentar(
    @Param('id', ParseIntPipe) id: number,
    @Param('renglonId', ParseIntPipe) renglonId: number,
    @Body() dto: ContrasenaLoteCorteDto,
    @Actor() actor: ActorHttp,
  ) {
    return LoteCortePresenter.detalle(
      await this.reintentarRenglon.execute({
        loteId: id,
        renglonId,
        usuarioId: actor.usuarioId,
        contrasenaActual: dto.contrasenaActual,
      }),
    );
  }
}
