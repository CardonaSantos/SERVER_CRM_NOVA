import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { Roles } from 'src/auth/decoradores/roles.decorator';
import {
  ROLES_ADMINISTRACION,
  ROLES_CREDITO,
} from 'src/auth/roles/grupos-roles';

import {
  ActualizarPlantillaLegalUseCase,
  CambiarEstadoPlantillaLegalUseCase,
  CrearPlantillaLegalUseCase,
  ListarPlantillasLegalesUseCase,
  ListarVariablesDocumentoUseCase,
  ObtenerPlantillaLegalUseCase,
} from '../../application/use-cases/plantillas-legales.use-cases';
import {
  ActualizarPlantillaLegalDto,
  CrearPlantillaLegalDto,
  ListarPlantillasLegalesQueryDto,
} from '../dto/documento.dto';
import { DocumentoPresenter } from '../presenters/documento.presenter';

/** Textos con variables para contratos y pagarés. Leer: crédito; escribir: administración. */
@ApiTags('plantillas-legales')
@Controller('plantillas-legales')
@Roles(...ROLES_CREDITO)
export class PlantillaLegalController {
  constructor(
    private readonly listar: ListarPlantillasLegalesUseCase,
    private readonly obtener: ObtenerPlantillaLegalUseCase,
    private readonly crear: CrearPlantillaLegalUseCase,
    private readonly actualizar: ActualizarPlantillaLegalUseCase,
    private readonly cambiarEstado: CambiarEstadoPlantillaLegalUseCase,
    private readonly variables: ListarVariablesDocumentoUseCase,
  ) {}

  /** Paginada y sin el texto de cada plantilla. `search` busca en el nombre. */
  @Get()
  async listado(@Query() query: ListarPlantillasLegalesQueryDto) {
    return DocumentoPresenter.plantillas(await this.listar.execute(query));
  }

  /** Variables que se pueden escribir como `{{clave}}`. */
  @Get('variables')
  listaVariables() {
    return DocumentoPresenter.variables(this.variables.execute());
  }

  @Get(':id')
  async detalle(@Param('id', ParseIntPipe) id: number) {
    return DocumentoPresenter.plantilla(await this.obtener.execute(id));
  }

  /** 400 `PLANTILLA_LEGAL_VARIABLES_DESCONOCIDAS` si usa una variable que no existe. */
  @Post()
  @Roles(...ROLES_ADMINISTRACION)
  async crearPlantilla(@Body() dto: CrearPlantillaLegalDto) {
    return DocumentoPresenter.plantilla(await this.crear.execute(dto));
  }

  /** Solo lo enviado cambia; el tipo no se cambia. Los contratos ya generados no se tocan. */
  @Patch(':id')
  @Roles(...ROLES_ADMINISTRACION)
  async actualizarPlantilla(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarPlantillaLegalDto,
  ) {
    return DocumentoPresenter.plantilla(await this.actualizar.execute(id, dto));
  }

  @Patch(':id/activar')
  @HttpCode(HttpStatus.OK)
  @Roles(...ROLES_ADMINISTRACION)
  async activar(@Param('id', ParseIntPipe) id: number) {
    return DocumentoPresenter.plantilla(
      await this.cambiarEstado.execute(id, true),
    );
  }

  @Patch(':id/desactivar')
  @HttpCode(HttpStatus.OK)
  @Roles(...ROLES_ADMINISTRACION)
  async desactivar(@Param('id', ParseIntPipe) id: number) {
    return DocumentoPresenter.plantilla(
      await this.cambiarEstado.execute(id, false),
    );
  }
}
