import {
  EmitirFacturaCicloInput,
  EmitirFacturaCicloResult,
  FacturacionFacadePort,
  ResultadoEmisionCiclo,
} from 'src/modules/facturacion/public/facturacion.facade.port';

const FECHA_PAGO = new Date('2027-03-05T06:00:00Z');

/**
 * Fachada de facturación falsa: emite una factura por cliente y periodo (id
 * 1000 + cliente) salvo que se fije otro resultado o un error.
 */
export class FacturacionFake implements FacturacionFacadePort {
  readonly emisiones: EmitirFacturaCicloInput[] = [];
  readonly resultados = new Map<number, ResultadoEmisionCiclo>();
  readonly pagadas = new Set<number>();
  readonly errores = new Map<number, Error>();
  private readonly emitidas = new Set<string>();

  generarPrimeraFactura(): Promise<never> {
    return Promise.reject(new Error('No se usa en el ciclo.'));
  }

  emitirFacturaCiclo(
    input: EmitirFacturaCicloInput,
  ): Promise<EmitirFacturaCicloResult> {
    this.emisiones.push(input);
    const error = this.errores.get(input.clienteId);
    if (error) return Promise.reject(error);

    const factura = {
      facturaId: 1000 + input.clienteId,
      seDebe: !this.pagadas.has(input.clienteId),
      fechaPagoEsperada: FECHA_PAGO,
    };
    const fijo = this.resultados.get(input.clienteId);
    if (fijo === 'NO_FACTURABLE' || fijo === 'PAGADA_POR_ADELANTADO') {
      return Promise.resolve({ resultado: fijo, factura: null });
    }
    const clave = `${input.clienteId}:${input.periodo}`;
    const resultado =
      fijo ?? (this.emitidas.has(clave) ? 'YA_EMITIDA' : 'EMITIDA');
    this.emitidas.add(clave);
    return Promise.resolve({ resultado, factura });
  }
}
