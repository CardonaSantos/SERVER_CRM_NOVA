import { Inject, Injectable } from '@nestjs/common';
import {
  ZONA_FACTURACION,
  ZonaFacturacionFacadePort,
} from 'src/modules/zona-facturacion/public/zona-facturacion.facade.port';
import { ConfiguracionCorteZonaReadModel } from 'src/modules/zona-facturacion/public/zona-facturacion.types';

/** Zonas con la cobranza activa (fuera de DESACTIVADO y configuradas). */
@Injectable()
export class ListarZonasCobranzaUseCase {
  constructor(
    @Inject(ZONA_FACTURACION)
    private readonly zonas: ZonaFacturacionFacadePort,
  ) {}

  execute(): Promise<ConfiguracionCorteZonaReadModel[]> {
    return this.zonas.listarConfiguracionesCorte();
  }
}
