import { Module } from '@nestjs/common';

import { ContratoModule } from './contrato/contrato.module';
import { CreditoClienteExpedienteModule } from './credito-cliente-expediente/credito-cliente-expediente.module';
import { CreditoCronModule } from './credito-cron/credito-cron.module';
import { CuotasPagoModule } from './cuotas-pago/cuotas-pago.module';
import { PlantillaLegalModule } from './plantilla-legal/plantilla-legal.module';
import {
  CreditoController,
  CreditoCuotasController,
} from './presentation/credito.controller';
import { VerifyCustomerModule } from './verify-customer/verify-customer.module';

/** Lo que falta por refactorizar de créditos (el resto está en `src/modules/credito`). */
@Module({
  controllers: [CreditoController, CreditoCuotasController],
  imports: [
    CreditoCronModule,
    CuotasPagoModule,
    CreditoClienteExpedienteModule,
    VerifyCustomerModule,
    ContratoModule,
    PlantillaLegalModule,
  ],
})
export class CreditoModule {}
