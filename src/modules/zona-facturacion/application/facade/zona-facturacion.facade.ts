import { Injectable } from '@nestjs/common';
import {
  CicloFacturacionZonaReadModel,
  ConfiguracionCorteZonaReadModel,
} from '../../domain/read-models/zona-facturacion-listado.read-model';
import { ZonaFacturacionFacadePort } from '../../public/zona-facturacion.facade.port';
import { ListarCiclosFacturacionUseCase } from '../use-cases/listar-ciclos-facturacion.use-case';
import { ListarConfiguracionesCorteUseCase } from '../use-cases/listar-configuraciones-corte.use-case';
import { VerificarZonaFacturacionAsignableUseCase } from '../use-cases/verificar-zona-facturacion-asignable.use-case';

@Injectable()
export class ZonaFacturacionFacade implements ZonaFacturacionFacadePort {
  constructor(
    private readonly verificar: VerificarZonaFacturacionAsignableUseCase,
    private readonly configuracionesCorte: ListarConfiguracionesCorteUseCase,
    private readonly ciclos: ListarCiclosFacturacionUseCase,
  ) {}

  verificarAsignable(zonaId: number): Promise<void> {
    return this.verificar.execute(zonaId);
  }

  listarConfiguracionesCorte(): Promise<ConfiguracionCorteZonaReadModel[]> {
    return this.configuracionesCorte.execute();
  }

  listarCiclosFacturacion(): Promise<CicloFacturacionZonaReadModel[]> {
    return this.ciclos.execute();
  }
}
