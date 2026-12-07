import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_CREDITO, ROLES_OFICINA } from 'src/auth/roles/grupos-roles';

import {
  CrearContratoCreditoUseCase,
  EliminarContratoCreditoUseCase,
  GenerarDocumentoCreditoUseCase,
  ObtenerContratoCreditoUseCase,
} from '../../application/use-cases/documento-credito.use-cases';
import {
  CrearContratoDto,
  GenerarDocumentoQueryDto,
} from '../dto/documento.dto';
import { DocumentoPresenter } from '../presenters/documento.presenter';

/** Documentos de un crédito: vista previa de una plantilla y el contrato guardado. */
@ApiTags('credito')
@Controller('credito/:id')
@Roles(...ROLES_CREDITO)
export class ContratoCreditoController {
  constructor(
    private readonly generar: GenerarDocumentoCreditoUseCase,
    private readonly obtener: ObtenerContratoCreditoUseCase,
    private readonly crear: CrearContratoCreditoUseCase,
    private readonly eliminar: EliminarContratoCreditoUseCase,
  ) {}

  /**
   * Rellena una plantilla con los datos del crédito, sin guardar nada.
   * 404 `CREDITO_NO_ENCONTRADO` / `PLANTILLA_LEGAL_NO_ENCONTRADA`.
   */
  @Get('documento')
  async documento(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: GenerarDocumentoQueryDto,
  ) {
    return DocumentoPresenter.documento(
      await this.generar.execute(id, query.plantillaId),
    );
  }

  /** `{ contrato: null }` si aún no tiene. */
  @Get('contrato')
  async contrato(@Param('id', ParseIntPipe) id: number) {
    return DocumentoPresenter.contratoEnvoltura(await this.obtener.execute(id));
  }

  /**
   * Genera y guarda el contrato con una plantilla de tipo `CONTRATO` activa.
   * 409 `CREDITO_CONTRATO_YA_EXISTE`, `PLANTILLA_LEGAL_NO_ES_CONTRATO`,
   * `PLANTILLA_LEGAL_INACTIVA`.
   */
  @Post('contrato')
  @Roles(...ROLES_OFICINA)
  async crearContrato(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CrearContratoDto,
  ) {
    return DocumentoPresenter.contrato(
      await this.crear.execute(id, dto.plantillaId),
    );
  }

  /** Borra el contrato guardado para poder generar otro. 404 `CREDITO_CONTRATO_NO_ENCONTRADO`. */
  @Delete('contrato')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(...ROLES_OFICINA)
  async eliminarContrato(@Param('id', ParseIntPipe) id: number) {
    await this.eliminar.execute(id);
  }
}
