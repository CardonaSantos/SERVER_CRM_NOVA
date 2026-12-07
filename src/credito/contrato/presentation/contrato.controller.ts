import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_CREDITO, ROLES_OFICINA } from 'src/auth/roles/grupos-roles';
import { EndpointRetirado } from 'src/common/endpoint-retirado/endpoint-retirado.decorator';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UsePipes,
  ValidationPipe,
  ParseIntPipe,
  Logger,
} from '@nestjs/common';
import { ContratoService } from '../app/contrato.service';
import { CreateContratoDto } from '../dto/create-contrato.dto';
import { UpdateContratoDto } from '../dto/update-contrato.dto';

@Controller('contrato')
@Roles(...ROLES_CREDITO)
export class ContratoController {
  private readonly logger = new Logger(ContratoService.name);

  constructor(private readonly contratoService: ContratoService) {}

  @Post()
  @Roles(...ROLES_OFICINA)
  @UsePipes(
    new ValidationPipe({
      whitelist: false,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async create(@Body() dto: CreateContratoDto) {
    return await this.contratoService.create(dto);
  }

  @Post(':id')
  @UsePipes(
    new ValidationPipe({
      whitelist: false,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async findById(@Param('id', ParseIntPipe) id: number) {
    return await this.contratoService.findById(id);
  }

  /** Borraba todos los contratos con cualquier sesión: retirado. */
  @Delete('delete/all')
  @EndpointRetirado()
  @UsePipes(
    new ValidationPipe({
      whitelist: false,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async deleteAll() {
    return await this.contratoService.deleteAll();
  }

  @Delete('delete/:id')
  @Roles(...ROLES_OFICINA)
  @UsePipes(
    new ValidationPipe({
      whitelist: false,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async deleteById(@Param('id', ParseIntPipe) id: number) {
    return await this.contratoService.deleteById(id);
  }

  @Get('')
  async findMany() {
    return await this.contratoService.findMany();
  }
}
