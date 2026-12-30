import {
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Actor, ActorHttp } from 'src/auth/decoradores/actor.decorator';
import { Roles } from 'src/auth/decoradores/roles.decorator';
import { ROLES_SUPERVISION } from 'src/auth/roles/grupos-roles';
import { ExportarHistorialUsuarioUseCase } from '../../application/use-cases/exportar-historial-usuario.use-case';
import { ListarHistorialUsuarioUseCase } from '../../application/use-cases/listar-historial-usuario.use-case';
import { ObtenerResumenHistorialUseCase } from '../../application/use-cases/obtener-resumen-historial.use-case';
import { TipoHistorial } from '../../domain/enums/tipo-historial.enum';
import { FiltrosHistorial } from '../../domain/read-models/historial.read-model';
import {
  FiltrosHistorialQueryDto,
  ListarHistorialQueryDto,
  PeriodoHistorialQueryDto,
} from '../dto/listar-historial-usuario-query.dto';
import { HistorialUsuarioPresenter } from '../presenters/historial-usuario.presenter';

const TIPO_XLSX =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function filtrosDe(
  usuarioId: number,
  query: FiltrosHistorialQueryDto,
): FiltrosHistorial {
  return {
    usuarioId,
    desde: query.desde ?? null,
    hasta: query.hasta ?? null,
    participacion: query.participacion ?? null,
    resueltos: query.resueltos ?? false,
    sortDir: query.sortDir ?? 'desc',
  };
}

/**
 * Lo que cada persona del equipo ha hecho. Solo lectura: el de cualquiera es
 * de supervisión; el de tickets propio, de cualquier sesión.
 */
@ApiTags('usuarios')
@Controller('usuarios')
export class UsuarioHistorialController {
  constructor(
    private readonly obtenerResumen: ObtenerResumenHistorialUseCase,
    private readonly listarHistorial: ListarHistorialUsuarioUseCase,
    private readonly exportarHistorial: ExportarHistorialUsuarioUseCase,
  ) {}

  /**
   * Los tickets de quien tiene la sesión (técnico, apoyo o quien los creó),
   * para la app del técnico. El usuario sale del token. Va antes que las rutas
   * con `:usuarioId`.
   */
  @Get('yo/historial/tickets')
  async misTickets(
    @Query() query: ListarHistorialQueryDto,
    @Actor() actor: ActorHttp,
  ) {
    return HistorialUsuarioPresenter.listado(
      await this.listarHistorial.execute({
        tipo: TipoHistorial.TICKETS,
        filtros: filtrosDe(actor.usuarioId, query),
        page: query.page,
        limit: query.limit,
      }),
    );
  }

  @Get(':usuarioId/historial/resumen')
  @Roles(...ROLES_SUPERVISION)
  async resumen(
    @Param('usuarioId', ParseIntPipe) usuarioId: number,
    @Query() query: PeriodoHistorialQueryDto,
  ) {
    return HistorialUsuarioPresenter.resumen(
      await this.obtenerResumen.execute({
        usuarioId,
        desde: query.desde ?? null,
        hasta: query.hasta ?? null,
      }),
    );
  }

  @Get(':usuarioId/historial/:tipo')
  @Roles(...ROLES_SUPERVISION)
  async listar(
    @Param('usuarioId', ParseIntPipe) usuarioId: number,
    @Param('tipo', new ParseEnumPipe(TipoHistorial)) tipo: TipoHistorial,
    @Query() query: ListarHistorialQueryDto,
  ) {
    return HistorialUsuarioPresenter.listado(
      await this.listarHistorial.execute({
        tipo,
        filtros: filtrosDe(usuarioId, query),
        page: query.page,
        limit: query.limit,
      }),
    );
  }

  @Get(':usuarioId/historial/:tipo/excel')
  @Roles(...ROLES_SUPERVISION)
  async excel(
    @Param('usuarioId', ParseIntPipe) usuarioId: number,
    @Param('tipo', new ParseEnumPipe(TipoHistorial)) tipo: TipoHistorial,
    @Query() query: FiltrosHistorialQueryDto,
  ) {
    const archivo = await this.exportarHistorial.execute({
      tipo,
      filtros: filtrosDe(usuarioId, query),
    });

    return new StreamableFile(archivo, {
      type: TIPO_XLSX,
      disposition: `attachment; filename="${tipo}_usuario_${usuarioId}.xlsx"`,
    });
  }
}
