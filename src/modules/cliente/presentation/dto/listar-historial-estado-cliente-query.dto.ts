import { IsEnum, IsOptional } from 'class-validator';
import { PaginacionQueryDto } from 'src/common/http/paginacion-query.dto';
import { ComoArreglo } from 'src/common/http/transformaciones-query';
import { TipoCambioCliente } from '../../domain/enums/tipo-cambio-cliente.enum';

/** `search` busca en el motivo y la descripción. Por omisión, el más reciente primero. */
export class ListarHistorialEstadoClienteQueryDto extends PaginacionQueryDto {
  /** Uno o varios tipos (`?tipos=CAMBIO_ESTADO&tipos=EXCLUSION_CORTE`). */
  @IsOptional()
  @ComoArreglo()
  @IsEnum(TipoCambioCliente, { each: true })
  tipos?: TipoCambioCliente[];
}
