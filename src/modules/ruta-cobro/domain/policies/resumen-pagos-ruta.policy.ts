import { PagoDeRuta } from '../read-models/ruta-cobro.read-model';
import { sumarSaldos } from './totales-ruta.policy';

export type ResumenPagosRuta = {
  cantidad: number;
  total: number;
  porMetodo: { metodoPago: string; cantidad: number; total: number }[];
};

/** Lo cobrado y cómo se cobró, de mayor a menor monto. */
export function resumirPagosRuta(
  pagos: Pick<PagoDeRuta, 'metodoPago' | 'montoPagado'>[],
): ResumenPagosRuta {
  const grupos = new Map<string, number[]>();
  for (const pago of pagos) {
    const montos = grupos.get(pago.metodoPago) ?? [];
    montos.push(pago.montoPagado);
    grupos.set(pago.metodoPago, montos);
  }

  return {
    cantidad: pagos.length,
    total: sumarSaldos(pagos.map((p) => p.montoPagado)),
    porMetodo: [...grupos]
      .map(([metodoPago, montos]) => ({
        metodoPago,
        cantidad: montos.length,
        total: sumarSaldos(montos),
      }))
      .sort((a, b) => b.total - a.total),
  };
}
