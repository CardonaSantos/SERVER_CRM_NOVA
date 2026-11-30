import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_SIN_TECNICO } from 'src/auth/roles/grupos-roles';
import { ListarComunicacionesClienteUseCase } from '../../application/use-cases/listar-comunicaciones-cliente.use-case';
import { ListarComunicacionesClienteQueryDto } from '../dto/listar-comunicaciones-cliente-query.dto';
import { ComunicacionClientePresenter } from '../presenters/comunicacion-cliente.presenter';

/**
 * Comunicaciones automáticas de un cliente. Vive bajo la ruta del cliente
 * porque es parte de su ficha; los datos son de este módulo.
 */
@ApiTags('clientes')
@Controller('internet-customer')
export class ComunicacionClienteController {
  constructor(private readonly listar: ListarComunicacionesClienteUseCase) {}

  /** Qué se le comunicó y en qué quedó cada mensaje. Todos menos el técnico. */
  @Get(':id/comunicaciones')
  @Roles(...ROLES_SIN_TECNICO)
  async comunicaciones(
    @Param('id', ParseIntPipe) clienteId: number,
    @Query() query: ListarComunicacionesClienteQueryDto,
  ) {
    return ComunicacionClientePresenter.listado(
      await this.listar.execute({
        clienteId,
        page: query.page,
        limit: query.limit,
        search: query.search,
        sortDir: query.sortDir,
        tipos: query.tipos,
        estados: query.estados,
        desde: query.desde,
        hasta: query.hasta,
      }),
    );
  }
}
