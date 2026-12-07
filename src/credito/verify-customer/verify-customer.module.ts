import { Module } from '@nestjs/common';
import { VerifyCustomerService } from './app/verify-customer.service';
import { PrismaModule } from 'src/prisma/prisma.module';
import { PrismaVerifyCustomerRepository } from './infraestructure/prisma-verify-customer.repo';
import { VERIFY_CUSTOMER_REPOSITORY } from './domain/verify-customer.repo';

@Module({
  imports: [PrismaModule],
  providers: [
    VerifyCustomerService,
    {
      useClass: PrismaVerifyCustomerRepository,
      provide: VERIFY_CUSTOMER_REPOSITORY,
    },
  ],
  exports: [VerifyCustomerService],
})
export class VerifyCustomerModule {}
