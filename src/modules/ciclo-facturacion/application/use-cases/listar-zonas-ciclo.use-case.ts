import { Inject, Injectable } from '@nestjs/common';
import {
  ZONA_FACTURACION,
  ZonaFacturacionFacadePort,
} from 'src/modules/zona-facturacion/public/zona-facturacion.facade.port';
import { CicloFacturacionZonaReadModel } from 'src/modules/zona-facturacion/public/zona-facturacion.types';

/** Zonas activas con sus días e interruptores de facturación. */
@Injectable()
export class ListarZonasCicloUseCase {
  constructor(
    @Inject(ZONA_FACTURACION)
    private readonly zonas: ZonaFacturacionFacadePort,
  ) {}

  execute(): Promise<CicloFacturacionZonaReadModel[]> {
    return this.zonas.listarCiclosFacturacion();
  }
}
