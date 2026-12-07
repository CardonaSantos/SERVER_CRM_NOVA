import { EstadoCuota, EstadoMora } from '../enums/credito.enum';
import { CuotaVista, ResumenCredito } from '../read-models/credito.read-model';

const redondear = (valor: number): number => Math.round(valor * 100) / 100;

/** Totales de un crédito a partir de sus cuotas; la UI no suma. */
export function resumirCredito(cuotas: readonly CuotaVista[]): ResumenCredito {
  let saldoCuotas = 0;
  let pagado = 0;
  let moraPendiente = 0;
  let cuotasPagadas = 0;
  let cuotasVencidas = 0;

  for (const cuota of cuotas) {
    pagado += cuota.montoPagado;
    if (cuota.estado === EstadoCuota.PAGADA) {
      cuotasPagadas += 1;
    } else {
      saldoCuotas += Math.max(cuota.montoTotal - cuota.montoPagado, 0);
    }
    if (cuota.estado === EstadoCuota.VENCIDA) cuotasVencidas += 1;
    for (const mora of cuota.moras) {
      if (mora.estado === EstadoMora.PENDIENTE) moraPendiente += mora.interes;
    }
  }

  const siguiente = [...cuotas]
    .sort((a, b) => a.numeroCuota - b.numeroCuota)
    .find((cuota) => cuota.estado !== EstadoCuota.PAGADA);

  return {
    saldoPendiente: redondear(saldoCuotas + moraPendiente),
    pagado: redondear(pagado),
    moraPendiente: redondear(moraPendiente),
    cuotasPagadas,
    cuotasVencidas,
    proximaCuota: siguiente
      ? {
          numeroCuota: siguiente.numeroCuota,
          fechaVenc: siguiente.fechaVenc,
          saldo: redondear(
            Math.max(siguiente.montoTotal - siguiente.montoPagado, 0),
          ),
        }
      : null,
  };
}
