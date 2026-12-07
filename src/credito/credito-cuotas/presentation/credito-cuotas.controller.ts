import { EndpointRetirado } from 'src/common/endpoint-retirado/endpoint-retirado.decorator';
import { Controller, Post, Body } from '@nestjs/common';
import { CreditoCuotasService } from '../app/credito-cuotas.service';
import { CreateCreditoCuotaDto } from 'src/credito/credito-cuotas/dto/create-credito-cuota.dto';

@Controller('credito-cuotas')
export class CreditoCuotasController {
  constructor(private readonly creditoCuotasService: CreditoCuotasService) {}

  /** Estaba vacío y no hacía nada: retirado. */
  @Post()
  @EndpointRetirado()
  async create(@Body() createCreditoCuotaDto: CreateCreditoCuotaDto) {
    // return await this.cre
  }
}
