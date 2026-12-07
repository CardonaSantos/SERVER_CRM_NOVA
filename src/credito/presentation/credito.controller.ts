import { EndpointRetirado } from 'src/common/endpoint-retirado/endpoint-retirado.decorator';
import {
  Controller,
  Post,
  Body,
  UsePipes,
  ValidationPipe,
  Logger,
  Delete,
} from '@nestjs/common';
import { CreditoService } from '../app/credito.service';
import { CrearCreditoDto } from '../dto/create-credito.dto';

import { Actor, ActorHttp } from 'src/auth/decoradores/actor.decorator';
import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_CREDITO } from 'src/auth/roles/grupos-roles';

@Controller('credito')
@Roles(...ROLES_CREDITO)
export class CreditoController {
  private readonly logger = new Logger(CreditoController.name);
  constructor(private readonly creditoService: CreditoService) {}

  /**
   * CREACION DE UN REGISTRO DE CREDITO POST
   * @param dto
   * @returns
   */
  @Post()
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  create(@Body() dto: CrearCreditoDto, @Actor() actor: ActorHttp) {
    // Quién lo registra sale de la sesión, no del cuerpo.
    return this.creditoService.create(dto, actor.usuarioId);
  }

  /**
   * ELIMINACION DE TODO
   * @returns
   */
  @Delete('delete-all')
  @EndpointRetirado()
  async deleteAll() {
    return await this.creditoService.deleteAll();
  }
}
