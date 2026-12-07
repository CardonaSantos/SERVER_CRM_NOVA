import { Controller, Post } from '@nestjs/common';

import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_CREDITO } from 'src/auth/roles/grupos-roles';
import { EndpointRetirado } from 'src/common/endpoint-retirado/endpoint-retirado.decorator';

/**
 * Rutas anteriores de pagos, reemplazadas por `POST /credito/:id/pagos`,
 * `POST /credito/:id/pagos/:pagoId/eliminar` y
 * `POST /credito/:id/moras/:moraId/pagar` (módulo `src/modules/credito`).
 * Responden 410 para que un cliente viejo no reciba un 404 confuso.
 */
@Controller('cuotas-pago')
@Roles(...ROLES_CREDITO)
export class CuotasPagoController {
  @Post('create-pago')
  @EndpointRetirado()
  createPagoCuota() {
    return undefined;
  }

  @Post('delete-pago')
  @EndpointRetirado()
  deletePagoCuota() {
    return undefined;
  }

  @Post('pay-mora-cuota')
  @EndpointRetirado()
  pagoMoraCuota() {
    return undefined;
  }
}
