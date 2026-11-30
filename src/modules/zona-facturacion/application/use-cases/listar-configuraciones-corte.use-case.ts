import { Inject, Injectable } from '@nestjs/common';
import {
  ZONA_FACTURACION_QUERY,
  ZonaFacturacionQueryPort,
} from '../../domain/ports/zona-facturacion-query.port';
import { ConfiguracionCorteZonaReadModel } from '../../domain/read-models/zona-facturacion-listado.read-model';

/** Zonas con el corte encendido y su configuración (para `cobranza`). */
@Injectable()
export class ListarConfiguracionesCorteUseCase {
  constructor(
    @Inject(ZONA_FACTURACION_QUERY)
    private readonly zonas: ZonaFacturacionQueryPort,
  ) {}

  execute(): Promise<ConfiguracionCorteZonaReadModel[]> {
    return this.zonas.findConfiguracionesCorte();
  }
}
