import { Injectable } from '@nestjs/common';
import { EstadoCobranzaCliente } from '../../../cliente-cobranza/public/cliente-cobranza.facade.port';
import {
  EmitirFacturaCicloInput,
  EmitirFacturaCicloResult,
  FacturacionFacadePort,
  GenerarPrimeraFacturaInput,
} from '../../public/facturacion.facade.port';
import { EmitirFacturaCicloUseCase } from '../use-cases/emitir-factura-ciclo.use-case';
import { GenerarPrimeraFacturaUseCase } from '../use-cases/generar-primera-factura.use-case';

@Injectable()
export class FacturacionFacade implements FacturacionFacadePort {
  constructor(
    private readonly primeraFactura: GenerarPrimeraFacturaUseCase,
    private readonly facturaCiclo: EmitirFacturaCicloUseCase,
  ) {}

  generarPrimeraFactura(
    input: GenerarPrimeraFacturaInput,
  ): Promise<{ estadoCobranza: EstadoCobranzaCliente }> {
    return this.primeraFactura.execute(input);
  }

  emitirFacturaCiclo(
    input: EmitirFacturaCicloInput,
  ): Promise<EmitirFacturaCicloResult> {
    return this.facturaCiclo.execute(input);
  }
}
