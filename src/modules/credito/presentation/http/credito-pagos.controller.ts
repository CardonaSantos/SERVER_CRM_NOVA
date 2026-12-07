import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Actor, ActorHttp } from 'src/auth/decoradores/actor.decorator';
import { Roles } from 'src/auth/decoradores/roles.decorator';
import {
  ROLES_ADMINISTRACION,
  ROLES_CREDITO,
} from 'src/auth/roles/grupos-roles';
import { OperacionSensible } from 'src/auth/step-up/operacion-sensible.decorator';

import { EliminarPagoCreditoUseCase } from '../../application/use-cases/eliminar-pago-credito.use-case';
import { PagarMoraCreditoUseCase } from '../../application/use-cases/pagar-mora-credito.use-case';
import { RegistrarPagoCreditoUseCase } from '../../application/use-cases/registrar-pago-credito.use-case';
import {
  EliminarPagoCreditoDto,
  RegistrarPagoCreditoDto,
} from '../dto/registrar-pago-credito.dto';

/** Pagos y moras de un crédito. Quién cobra sale de la sesión. */
@ApiTags('credito')
@Controller('credito')
@Roles(...ROLES_CREDITO)
export class CreditoPagosController {
  constructor(
    private readonly registrar: RegistrarPagoCreditoUseCase,
    private readonly eliminar: EliminarPagoCreditoUseCase,
    private readonly pagarMora: PagarMoraCreditoUseCase,
  ) {}

  /**
   * Abona a una cuota. 404 `CREDITO_NO_ENCONTRADO` / `CREDITO_CUOTA_NO_ENCONTRADA`;
   * 409 `CREDITO_NO_ACEPTA_PAGOS` (completado o cancelado); 400
   * `CREDITO_PAGO_EXCEDE_SALDO` / `CREDITO_PAGO_FECHA_FUTURA`.
   */
  @Post(':id/pagos')
  async registrarPago(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RegistrarPagoCreditoDto,
    @Actor() actor: ActorHttp,
  ) {
    return this.registrar.execute({
      ...dto,
      creditoId: id,
      usuarioId: actor.usuarioId,
    });
  }

  /**
   * Borra el pago y devuelve su saldo a la cuota: solo administración y con
   * su contraseña. 404 `CREDITO_PAGO_NO_ENCONTRADO`; 409 `CREDITO_CANCELADO`.
   */
  @Post(':id/pagos/:pagoId/eliminar')
  @HttpCode(HttpStatus.OK)
  @Roles(...ROLES_ADMINISTRACION)
  @OperacionSensible()
  async eliminarPago(
    @Param('id', ParseIntPipe) id: number,
    @Param('pagoId', ParseIntPipe) pagoId: number,
    // El cuerpo solo trae la contraseña: la valida el interceptor de step-up.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    @Body() _dto: EliminarPagoCreditoDto,
  ) {
    return this.eliminar.execute({ creditoId: id, pagoId });
  }

  /** Marca una mora como pagada. 404 `CREDITO_MORA_NO_ENCONTRADA`; 409 `CREDITO_MORA_YA_PAGADA`. */
  @Post(':id/moras/:moraId/pagar')
  @HttpCode(HttpStatus.OK)
  async pagarMoraDeCuota(
    @Param('id', ParseIntPipe) id: number,
    @Param('moraId', ParseIntPipe) moraId: number,
    @Actor() actor: ActorHttp,
  ) {
    return this.pagarMora.execute({
      creditoId: id,
      moraId,
      usuarioId: actor.usuarioId,
    });
  }
}
