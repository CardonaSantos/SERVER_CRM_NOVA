import { Module } from '@nestjs/common';

import { ContratoModule } from './contrato/contrato.module';
import { CreditoCronModule } from './credito-cron/credito-cron.module';
import { CuotasPagoModule } from './cuotas-pago/cuotas-pago.module';
import { PlantillaLegalModule } from './plantilla-legal/plantilla-legal.module';
import {
  CreditoClienteExpedienteController,
  CreditoController,
  CreditoCuotasController,
} from './presentation/credito.controller';
import { VerifyCustomerModule } from './verify-customer/verify-customer.module';

/** Lo que falta por refactorizar de créditos (el resto está en `src/modules/credito`). */
@Module({
  controllers: [
    CreditoController,
    CreditoCuotasController,
    CreditoClienteExpedienteController,
  ],
  imports: [
    CreditoCronModule,
    CuotasPagoModule,
    VerifyCustomerModule,
    ContratoModule,
    PlantillaLegalModule,
  ],
})
export class CreditoModule {}
