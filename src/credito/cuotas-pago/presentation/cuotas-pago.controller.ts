import {
  Controller,
  Post,
  Body,
  UsePipes,
  ValidationPipe,
  Delete,
  Logger,
  Param,
} from '@nestjs/common';
import { CuotasPagoService } from '../app/cuotas-pago.service';
import { CreateCuotasPagoDto } from '../dto/create-cuotas-pago.dto';
import { DeletePagoCuotaDto } from '../dto/delete-pago.dto';
import { PayMoraCuotaDto } from '../dto/pay-mora-cuota.dto';

import { Actor, ActorHttp } from 'src/auth/decoradores/actor.decorator';
import { Roles } from 'src/auth/decoradores/roles.decorator';
import {
  ROLES_ADMINISTRACION,
  ROLES_CREDITO,
} from 'src/auth/roles/grupos-roles';
import { OperacionSensible } from 'src/auth/step-up/operacion-sensible.decorator';

@Controller('cuotas-pago')
@Roles(...ROLES_CREDITO)
export class CuotasPagoController {
  private readonly logger = new Logger(CuotasPagoController.name);
  constructor(private readonly cuotasPagoService: CuotasPagoService) {}

  @Post('create-pago')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async createPagoCuota(
    @Body() dto: CreateCuotasPagoDto,
    @Actor() actor: ActorHttp,
  ) {
    return this.cuotasPagoService.registrarPago(dto, actor.usuarioId);
  }

  /** Eliminar un pago devuelve el saldo a la cuota: solo administración y con su contraseña. */
  @Post('delete-pago')
  @Roles(...ROLES_ADMINISTRACION)
  @OperacionSensible()
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async deletePagoCuota(@Body() dto: DeletePagoCuotaDto) {
    return this.cuotasPagoService.deletePago(dto.pagoCuotaId);
  }

  @Post('pay-mora-cuota')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async pagoMoraCuota(@Body() dto: PayMoraCuotaDto, @Actor() actor: ActorHttp) {
    return this.cuotasPagoService.papagoMoraCuotay(dto, actor.usuarioId);
  }
}
