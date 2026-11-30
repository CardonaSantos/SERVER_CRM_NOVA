import { EstadoCobranzaCliente } from '../../cliente-cobranza/public/cliente-cobranza.facade.port';
import {
  EmitirFacturaCicloInput,
  EmitirFacturaCicloResult,
  FacturaDelCiclo,
  ResultadoEmisionCiclo,
} from '../application/use-cases/emitir-factura-ciclo.use-case';
import { GenerarPrimeraFacturaInput } from '../application/use-cases/generar-primera-factura.use-case';

export type {
  EmitirFacturaCicloInput,
  EmitirFacturaCicloResult,
  FacturaDelCiclo,
  GenerarPrimeraFacturaInput,
  ResultadoEmisionCiclo,
};

export const FACTURACION = Symbol('FACTURACION');

export interface FacturacionFacadePort {
  /**
   * Genera la factura con la que nace un cliente y actualiza su cobranza.
   * Llámala dentro de la unidad de trabajo del alta.
   * @throws FacturacionReferenciaInvalidaError si la zona o el plan no existen.
   */
  generarPrimeraFactura(
    input: GenerarPrimeraFacturaInput,
  ): Promise<{ estadoCobranza: EstadoCobranzaCliente }>;

  /**
   * Factura del periodo que genera la jornada para un cliente de la zona, con
   * el cálculo de siempre, y su cobranza recalculada (unidad de trabajo
   * propia). No lanza si el cliente ya no se puede facturar, ya tiene la
   * factura o pagó por adelantado: lo dice el resultado.
   */
  emitirFacturaCiclo(
    input: EmitirFacturaCicloInput,
  ): Promise<EmitirFacturaCicloResult>;
}
