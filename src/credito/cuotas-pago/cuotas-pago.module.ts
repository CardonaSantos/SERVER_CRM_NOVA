import { Module } from '@nestjs/common';

import { CuotasPagoController } from './presentation/cuotas-pago.controller';

@Module({ controllers: [CuotasPagoController] })
export class CuotasPagoModule {}
