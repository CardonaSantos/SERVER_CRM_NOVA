import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_SIN_COBRADOR } from 'src/auth/roles/grupos-roles';
import { PaginacionQueryDto } from 'src/common/http/paginacion-query.dto';
import { ListarFacturasEliminadasUseCase } from '../../application/use-cases/listar-facturas-eliminadas.use-case';
import { FacturaPresenter } from '../presenters/factura.presenter';

/** Bitácora de facturas eliminadas: solo se consulta, nunca se borra. */
@ApiTags('factura-eliminacion')
@Controller('factura-eliminacion')
@Roles(...ROLES_SIN_COBRADOR)
export class FacturaEliminacionController {
  constructor(private readonly listar: ListarFacturasEliminadasUseCase) {}

  @Get()
  async eliminadas(@Query() query: PaginacionQueryDto) {
    return FacturaPresenter.eliminadas(
      await this.listar.execute({
        page: query.page,
        limit: query.limit,
        search: query.search,
      }),
    );
  }
}
