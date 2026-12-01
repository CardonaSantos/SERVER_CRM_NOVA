import { Inject, Injectable } from '@nestjs/common';
import { ZonaFacturacionNoEncontradaError } from '../../domain/errors/zona-facturacion.errors';
import {
  ZONA_FACTURACION_QUERY,
  ZonaFacturacionQueryPort,
} from '../../domain/ports/zona-facturacion-query.port';
import { ZonaFacturacionListItem } from '../../domain/read-models/zona-facturacion-listado.read-model';

/**
 * Una zona activa con sus contadores, tal como aparece en el listado. La usan
 * las pantallas de edición y de corte. Una zona eliminada no se encuentra.
 */
@Injectable()
export class ObtenerZonaFacturacionUseCase {
  constructor(
    @Inject(ZONA_FACTURACION_QUERY)
    private readonly consulta: ZonaFacturacionQueryPort,
  ) {}

  async execute(zonaId: number): Promise<ZonaFacturacionListItem> {
    const zona = await this.consulta.findById(zonaId);
    if (!zona) throw new ZonaFacturacionNoEncontradaError();

    return zona;
  }
}
