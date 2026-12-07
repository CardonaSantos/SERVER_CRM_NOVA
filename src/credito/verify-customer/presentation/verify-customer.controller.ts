import {
  Controller,
  Post,
  Body,
  UsePipes,
  ValidationPipe,
  Get,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import { VerifyCustomerService } from '../app/verify-customer.service';

import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_CREDITO } from 'src/auth/roles/grupos-roles';

@Controller('verify-customer')
@Roles(...ROLES_CREDITO)
export class VerifyCustomerController {
  constructor(private readonly verifyCustomerService: VerifyCustomerService) {}

  @Get(':id')
  async verifyClient(@Param('id', ParseIntPipe) id: number) {
    return await this.verifyCustomerService.verifyCustomer(id);
  }
}
