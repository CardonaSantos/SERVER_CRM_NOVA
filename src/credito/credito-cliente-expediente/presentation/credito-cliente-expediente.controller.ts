import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_CREDITO, ROLES_OFICINA } from 'src/auth/roles/grupos-roles';
import { EndpointRetirado } from 'src/common/endpoint-retirado/endpoint-retirado.decorator';
import {
  Controller,
  Post,
  Body,
  Param,
  UseInterceptors,
  UploadedFiles,
  ParseIntPipe,
  Get,
  BadRequestException,
  Logger,
  UsePipes,
  ValidationPipe,
  Delete,
} from '@nestjs/common';
import { CreditoClienteExpedienteService } from '../app/credito-cliente-expediente.service';
import { UploadArchivosDto } from '../dto/create-credito-cliente-expediente.dto';
import { FilesInterceptor } from '@nestjs/platform-express';

@Controller('credito-cliente-expediente')
@Roles(...ROLES_CREDITO)
export class CreditoClienteExpedienteController {
  private readonly logger = new Logger(CreditoClienteExpedienteController.name);
  constructor(
    private readonly creditoClienteExpedienteService: CreditoClienteExpedienteService,
  ) {}

  @Post(':clienteId/archivos')
  @UseInterceptors(FilesInterceptor('files'))
  @UsePipes(
    new ValidationPipe({
      whitelist: false,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async uploadArchivos(
    @Param('clienteId', ParseIntPipe) clienteId: number,
    @UploadedFiles() files: Array<Express.Multer.File>,
    @Body() dto: UploadArchivosDto,
  ) {
    this.logger.log(`--- Debug Upload Cliente ${clienteId} ---`);
    this.logger.log(`Archivos recibidos: ${files?.length || 0}`);

    if (!files || files.length === 0) {
      throw new BadRequestException('No se enviaron archivos');
    }
    if (files.length !== dto.tipos.length) {
      throw new BadRequestException(
        `La cantidad de archivos (${files.length}) no coincide con la cantidad de tipos enviados (${dto.tipos.length})`,
      );
    }

    return this.creditoClienteExpedienteService.orquestarCreacionExpediente(
      clienteId,
      files,
      dto,
    );
  }

  /** Listaba los expedientes de todos los clientes con las direcciones de sus archivos: retirado. */
  @Get('')
  @EndpointRetirado()
  async getAllArchivos() {
    return this.creditoClienteExpedienteService.getAllArchivos();
  }

  @Get(':creditoId/expediente')
  async getExpedientePorCredito(
    @Param('creditoId', ParseIntPipe) creditoId: number,
  ) {
    return this.creditoClienteExpedienteService.obtenerExpedientePorCredito(
      creditoId,
    );
  }

  @Delete('delete-all-archivo')
  @EndpointRetirado()
  async deleteAllArchivos() {
    return this.creditoClienteExpedienteService.deleteAllArchivos();
  }

  @Delete(':id')
  @Roles(...ROLES_OFICINA)
  async deleteExpediente(@Param('id', ParseIntPipe) id: number) {
    return this.creditoClienteExpedienteService.deleteExpediente(id);
  }
}
