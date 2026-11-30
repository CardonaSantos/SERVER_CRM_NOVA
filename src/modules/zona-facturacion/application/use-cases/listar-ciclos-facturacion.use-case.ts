import { Inject, Injectable } from '@nestjs/common';
import {
  ZONA_FACTURACION_QUERY,
  ZonaFacturacionQueryPort,
} from '../../domain/ports/zona-facturacion-query.port';
import { CicloFacturacionZonaReadModel } from '../../domain/read-models/zona-facturacion-listado.read-model';

/** Días e interruptores de facturación de las zonas (para `ciclo-facturacion`). */
@Injectable()
export class ListarCiclosFacturacionUseCase {
  constructor(
    @Inject(ZONA_FACTURACION_QUERY)
    private readonly zonas: ZonaFacturacionQueryPort,
  ) {}

  execute(): Promise<CicloFacturacionZonaReadModel[]> {
    return this.zonas.findCiclosFacturacion();
  }
}
