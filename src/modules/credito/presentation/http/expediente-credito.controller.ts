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
  Put,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';

import { Actor, ActorHttp } from 'src/auth/decoradores/actor.decorator';
import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_CREDITO, ROLES_OFICINA } from 'src/auth/roles/grupos-roles';

import { EliminarExpedienteUseCase } from '../../application/use-cases/eliminar-expediente.use-case';
import { GuardarExpedienteUseCase } from '../../application/use-cases/guardar-expediente.use-case';
import { ObtenerExpedienteUseCase } from '../../application/use-cases/obtener-expediente.use-case';
import { SubirArchivosExpedienteUseCase } from '../../application/use-cases/subir-archivos-expediente.use-case';
import { CreditoArchivoInvalidoError } from '../../domain/errors/credito.errors';
import {
  MAXIMO_ARCHIVOS_POR_ENVIO,
  MAXIMO_BYTES_ARCHIVO,
} from '../../domain/policies/archivo-expediente.policy';
import {
  GuardarExpedienteDto,
  SubirArchivosExpedienteDto,
} from '../dto/expediente.dto';
import { ExpedientePresenter } from '../presenters/expediente.presenter';

/** Expediente del cliente para el crédito: datos, referencias y archivos. */
@ApiTags('credito')
@Controller('credito/cliente/:clienteId/expediente')
@Roles(...ROLES_CREDITO)
export class ExpedienteCreditoController {
  constructor(
    private readonly obtener: ObtenerExpedienteUseCase,
    private readonly guardar: GuardarExpedienteUseCase,
    private readonly subir: SubirArchivosExpedienteUseCase,
    private readonly eliminar: EliminarExpedienteUseCase,
  ) {}

  /** `{ expediente: null }` si el cliente aún no tiene. 404 `CREDITO_CLIENTE_NO_ENCONTRADO`. */
  @Get()
  async detalle(@Param('clienteId', ParseIntPipe) clienteId: number) {
    return ExpedientePresenter.envoltura(await this.obtener.execute(clienteId));
  }

  /** Crea o reemplaza los datos y las referencias; los archivos no se tocan. */
  @Put()
  async guardarDatos(
    @Param('clienteId', ParseIntPipe) clienteId: number,
    @Body() dto: GuardarExpedienteDto,
  ) {
    return ExpedientePresenter.item(
      await this.guardar.execute(clienteId, {
        fuenteIngresos: dto.fuenteIngresos ?? null,
        tieneDeudas: dto.tieneDeudas ?? null,
        detalleDeudas: dto.detalleDeudas ?? null,
        referencias: (dto.referencias ?? []).map((r) => ({ ...r })),
      }),
    );
  }

  /**
   * Suma archivos (`multipart/form-data`: `archivos` y un `tipos` por archivo).
   * JPG, PNG, WebP o PDF; hasta 10 por envío, 10 MB cada uno, 30 por expediente.
   * 400 `CREDITO_ARCHIVO_INVALIDO`; 409 `CREDITO_EXPEDIENTE_LLENO`.
   */
  @Post('archivos')
  @UseInterceptors(
    // El transporte deja margen sobre los límites reales para que el rechazo lo dé
    // la regla de negocio, con un mensaje que el usuario entiende.
    FilesInterceptor('archivos', MAXIMO_ARCHIVOS_POR_ENVIO * 2, {
      limits: { fileSize: MAXIMO_BYTES_ARCHIVO + 2 * 1024 * 1024 },
    }),
  )
  async subirArchivos(
    @Param('clienteId', ParseIntPipe) clienteId: number,
    @UploadedFiles() archivos: Express.Multer.File[] | undefined,
    @Body() dto: SubirArchivosExpedienteDto,
    @Actor() actor: ActorHttp,
  ) {
    const lista = archivos ?? [];
    if (lista.length !== dto.tipos.length) {
      throw new CreditoArchivoInvalidoError(
        'Cada archivo necesita su tipo, en el mismo orden.',
      );
    }
    return ExpedientePresenter.item(
      await this.subir.execute({
        clienteId,
        empresaId: actor.empresaId,
        archivos: lista.map((archivo, i) => ({
          bytes: archivo.buffer,
          nombreArchivo: archivo.originalname || 'archivo',
          tipo: dto.tipos[i],
          descripcion: dto.descripciones?.[i]?.trim() || null,
        })),
      }),
    );
  }

  /** Quita un archivo. 404 `CREDITO_ARCHIVO_NO_ENCONTRADO`. */
  @Delete('archivos/:archivoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(...ROLES_OFICINA)
  async quitarArchivo(
    @Param('clienteId', ParseIntPipe) clienteId: number,
    @Param('archivoId', ParseIntPipe) archivoId: number,
  ) {
    await this.eliminar.eliminarArchivo(clienteId, archivoId);
  }

  /** Borra el expediente entero con sus archivos. 404 `CREDITO_EXPEDIENTE_NO_ENCONTRADO`. */
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(...ROLES_OFICINA)
  async quitarExpediente(@Param('clienteId', ParseIntPipe) clienteId: number) {
    await this.eliminar.eliminarExpediente(clienteId);
  }
}
