import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Actor, ActorHttp } from 'src/auth/decoradores/actor.decorator';
import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_CREDITO } from 'src/auth/roles/grupos-roles';

import { CalificarClienteUseCase } from '../../application/use-cases/calificar-cliente.use-case';
import { CrearCreditoUseCase } from '../../application/use-cases/crear-credito.use-case';
import { ContarCreditosUseCase } from '../../application/use-cases/contar-creditos.use-case';
import { ListarCreditosUseCase } from '../../application/use-cases/listar-creditos.use-case';
import { ObtenerCreditoUseCase } from '../../application/use-cases/obtener-credito.use-case';
import { CrearCreditoDto } from '../dto/crear-credito.dto';
import {
  ContarCreditosQueryDto,
  ListarCreditosQueryDto,
} from '../dto/listar-creditos-query.dto';
import { CreditoPresenter } from '../presenters/credito.presenter';

/** Créditos: lista, detalle, calificación y alta. Pagos en `CreditoPagosController`. */
@ApiTags('credito')
@Controller('credito')
@Roles(...ROLES_CREDITO)
export class CreditoController {
  constructor(
    private readonly listar: ListarCreditosUseCase,
    private readonly contar: ContarCreditosUseCase,
    private readonly obtener: ObtenerCreditoUseCase,
    private readonly calificar: CalificarClienteUseCase,
    private readonly crear: CrearCreditoUseCase,
  ) {}

  /**
   * Crea el crédito con todas sus cuotas (o ninguna si algo falla) y responde
   * con su detalle. Quién lo registra sale de la sesión. 404
   * `CREDITO_CLIENTE_NO_ENCONTRADO`; 400 `CREDITO_ENGANCHE_INVALIDO` /
   * `CREDITO_PLAN_INVALIDO`.
   */
  @Post()
  async crearCredito(@Body() dto: CrearCreditoDto, @Actor() actor: ActorHttp) {
    const id = await this.crear.execute({ ...dto, usuarioId: actor.usuarioId });
    return CreditoPresenter.detalle(await this.obtener.execute(id));
  }

  /** Lista paginada, con los totales de cada crédito (`resumen`). */
  @Get()
  async listado(@Query() query: ListarCreditosQueryDto) {
    return CreditoPresenter.listado(await this.listar.execute(query));
  }

  /** Cuántos créditos hay por estado con la búsqueda y el cliente dados. */
  @Get('contadores')
  async contadores(@Query() query: ContarCreditosQueryDto) {
    return CreditoPresenter.contadores(await this.contar.execute(query));
  }

  /**
   * Cómo ha pagado un cliente sus facturas de internet, para decidir si se
   * le da crédito. 404 `CREDITO_CLIENTE_NO_ENCONTRADO`.
   */
  @Get('cliente/:clienteId/calificacion')
  async calificacion(@Param('clienteId', ParseIntPipe) clienteId: number) {
    return CreditoPresenter.calificacion(
      await this.calificar.execute(clienteId),
    );
  }

  /** Detalle con cuotas, moras y pagos. 404 `CREDITO_NO_ENCONTRADO`. */
  @Get(':id')
  async detalle(@Param('id', ParseIntPipe) id: number) {
    return CreditoPresenter.detalle(await this.obtener.execute(id));
  }
}
