import { Module } from '@nestjs/common';

import { CreditoCronModule } from './credito-cron/credito-cron.module';
import { CuotasPagoModule } from './cuotas-pago/cuotas-pago.module';
import {
  CreditoClienteExpedienteController,
  CreditoController,
  ContratoRetiradoController,
  CreditoCuotasController,
  PlantillaLegalRetiradaController,
} from './presentation/credito.controller';
import { VerifyCustomerModule } from './verify-customer/verify-customer.module';

/** Lo que falta por refactorizar de créditos (el resto está en `src/modules/credito`). */
@Module({
  controllers: [
    CreditoController,
    CreditoCuotasController,
    CreditoClienteExpedienteController,
    ContratoRetiradoController,
    PlantillaLegalRetiradaController,
  ],
  imports: [CreditoCronModule, CuotasPagoModule, VerifyCustomerModule],
})
export class CreditoModule {}
