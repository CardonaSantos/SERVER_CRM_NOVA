import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';

import { Actor, ActorHttp } from 'src/auth/decoradores/actor.decorator';
import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_PPPOE } from 'src/auth/roles/grupos-roles';
import { OperacionSensible } from 'src/auth/step-up/operacion-sensible.decorator';

import { CreateMikroTikDto } from '../dto/create-mikro-tik.dto';

import { UpdateMikroTikDto } from '../dto/update-mikro-tik.dto';

import { CrearMikrotikRouterUseCase } from '../application/use-cases/crear-mikrotik-router.use-case';

import { ActualizarMikrotikRouterUseCase } from '../application/use-cases/actualizar-mikrotik-router.use-case';

import { ObtenerMikrotikRouterUseCase } from '../application/use-cases/obtener-mikrotik-router.use-case';

import { ListarMikrotikRoutersUseCase } from '../application/use-cases/listar-mikrotik-routers.use-case';

import { EliminarMikrotikRouterUseCase } from '../application/use-cases/eliminar-mikrotik-router.use-case';
import { RetirarMikrotikRouterUseCase } from '../application/use-cases/retirar-mikrotik-router.use-case';
import { ReactivarMikrotikRouterUseCase } from '../application/use-cases/reactivar-mikrotik-router.use-case';

@Controller('mikro-tik')
export class MikroTikController {
  constructor(
    private readonly crearMikrotikRouter: CrearMikrotikRouterUseCase,

    private readonly actualizarMikrotikRouter: ActualizarMikrotikRouterUseCase,

    private readonly obtenerMikrotikRouter: ObtenerMikrotikRouterUseCase,

    private readonly listarMikrotikRouters: ListarMikrotikRoutersUseCase,

    private readonly eliminarMikrotikRouter: EliminarMikrotikRouterUseCase,

    private readonly retirarMikrotikRouter: RetirarMikrotikRouterUseCase,

    private readonly reactivarMikrotikRouter: ReactivarMikrotikRouterUseCase,
  ) {}

  @Post()
  @Roles(...ROLES_PPPOE)
  create(
    @Body()
    dto: CreateMikroTikDto,
  ) {
    return this.crearMikrotikRouter.execute(dto);
  }

  @Get()
  getAll() {
    return this.listarMikrotikRouters.execute();
  }

  @Get(':id')
  getById(
    @Param('id', ParseIntPipe)
    id: number,
  ) {
    return this.obtenerMikrotikRouter.execute(id);
  }

  @Patch(':id')
  @Roles(...ROLES_PPPOE)
  @OperacionSensible()
  update(
    @Param('id', ParseIntPipe)
    id: number,

    @Body()
    dto: UpdateMikroTikDto,

    @Actor() actor: ActorHttp,
  ) {
    return this.actualizarMikrotikRouter.execute({
      id,

      ...dto,

      usuarioId: actor.usuarioId,
    });
  }

  @Patch(':id/desactivar')
  @Roles(...ROLES_PPPOE)
  desactivar(
    @Param('id', ParseIntPipe)
    id: number,
  ) {
    return this.retirarMikrotikRouter.execute(id);
  }

  @Patch(':id/reactivar')
  @Roles(...ROLES_PPPOE)
  reactivar(
    @Param('id', ParseIntPipe)
    id: number,
  ) {
    return this.reactivarMikrotikRouter.execute(id);
  }

  @Delete(':id')
  @Roles(...ROLES_PPPOE)
  deleteById(
    @Param('id', ParseIntPipe)
    id: number,
  ) {
    return this.eliminarMikrotikRouter.execute(id);
  }
}
