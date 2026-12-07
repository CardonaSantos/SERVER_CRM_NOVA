import { EstadoCredito, EstadoCuota, EstadoMora } from '../enums/credito.enum';
import {
  CreditoCanceladoError,
  CreditoCuotaNoEncontradaError,
  CreditoMoraNoEncontradaError,
  CreditoMoraYaPagadaError,
  CreditoNoAceptaPagosError,
  CreditoPagoExcedeSaldoError,
  CreditoPagoFechaFuturaError,
  CreditoPagoMontoInvalidoError,
} from '../errors/credito.errors';

/** Los importes viajan en centavos enteros: sin errores de coma flotante. */
export type CuotaCobro = {
  id: number;
  numeroCuota: number;
  /** Día de Guatemala `YYYY-MM-DD`. */
  venceDia: string;
  totalCent: number;
  pagadoCent: number;
  estado: EstadoCuota;
  moras: { id: number; estado: EstadoMora }[];
};

export type CreditoCobroProps = {
  id: number;
  estado: EstadoCredito;
  cuotas: CuotaCobro[];
};

/** Lo que hay que escribir tras una operación. */
export type CambioCobro = {
  cuotas: { id: number; pagadoCent: number; estado: EstadoCuota }[];
  estadoCredito: EstadoCredito;
};

export function estadoDeCuota(
  cuota: Pick<CuotaCobro, 'totalCent' | 'pagadoCent' | 'venceDia'>,
  hoy: string,
): EstadoCuota {
  if (cuota.pagadoCent >= cuota.totalCent) return EstadoCuota.PAGADA;
  if (cuota.venceDia < hoy) return EstadoCuota.VENCIDA;
  return cuota.pagadoCent > 0 ? EstadoCuota.PARCIAL : EstadoCuota.PENDIENTE;
}

/** Cobros de un crédito: registrar un pago, quitarlo y pagar una mora. */
export class CreditoCobroEntity {
  readonly id: number;
  private estado: EstadoCredito;
  private readonly cuotas: CuotaCobro[];

  private constructor(props: CreditoCobroProps) {
    this.id = props.id;
    this.estado = props.estado;
    this.cuotas = props.cuotas.map((c) => ({
      ...c,
      moras: c.moras.map((m) => ({ ...m })),
    }));
  }

  static rehidratar(props: CreditoCobroProps): CreditoCobroEntity {
    return new CreditoCobroEntity(props);
  }

  saldoDe(cuotaId: number): number {
    return this.cuota(cuotaId).totalCent - this.cuota(cuotaId).pagadoCent;
  }

  registrarPago(params: {
    cuotaId: number;
    montoCent: number;
    fechaPago: string | null;
    hoy: string;
  }): CambioCobro {
    if (
      this.estado === EstadoCredito.COMPLETADO ||
      this.estado === EstadoCredito.CANCELADO
    ) {
      throw new CreditoNoAceptaPagosError();
    }
    if (!Number.isInteger(params.montoCent) || params.montoCent <= 0) {
      throw new CreditoPagoMontoInvalidoError();
    }
    if (params.fechaPago && params.fechaPago > params.hoy) {
      throw new CreditoPagoFechaFuturaError();
    }
    const cuota = this.cuota(params.cuotaId);
    const saldo = cuota.totalCent - cuota.pagadoCent;
    if (params.montoCent > saldo) {
      throw new CreditoPagoExcedeSaldoError(saldo / 100);
    }

    cuota.pagadoCent += params.montoCent;
    return this.cerrar([cuota], params.hoy);
  }

  /** Devuelve a cada cuota lo que ese pago le había abonado. */
  quitarPago(
    aplicaciones: readonly { cuotaId: number; montoCent: number }[],
    hoy: string,
  ): CambioCobro {
    if (this.estado === EstadoCredito.CANCELADO) {
      throw new CreditoCanceladoError();
    }
    const tocadas = aplicaciones.map((a) => {
      const cuota = this.cuota(a.cuotaId);
      cuota.pagadoCent = Math.max(cuota.pagadoCent - a.montoCent, 0);
      return cuota;
    });
    return this.cerrar(tocadas, hoy);
  }

  pagarMora(moraId: number, hoy: string): CambioCobro {
    if (this.estado === EstadoCredito.CANCELADO) {
      throw new CreditoCanceladoError();
    }
    const cuota = this.cuotas.find((c) => c.moras.some((m) => m.id === moraId));
    const mora = cuota?.moras.find((m) => m.id === moraId);
    if (!cuota || !mora) throw new CreditoMoraNoEncontradaError();
    if (mora.estado === EstadoMora.PAGADA) throw new CreditoMoraYaPagadaError();

    mora.estado = EstadoMora.PAGADA;
    return this.cerrar([cuota], hoy);
  }

  private cuota(id: number): CuotaCobro {
    const cuota = this.cuotas.find((c) => c.id === id);
    if (!cuota) throw new CreditoCuotaNoEncontradaError();
    return cuota;
  }

  private cerrar(tocadas: CuotaCobro[], hoy: string): CambioCobro {
    for (const cuota of tocadas) cuota.estado = estadoDeCuota(cuota, hoy);
    this.estado = this.estadoTrasCambio();
    return {
      cuotas: tocadas.map((c) => ({
        id: c.id,
        pagadoCent: c.pagadoCent,
        estado: c.estado,
      })),
      estadoCredito: this.estado,
    };
  }

  /**
   * Completado solo con todas las cuotas pagadas y sin moras pendientes. Un
   * pago nunca pasa un crédito activo a en mora (eso lo hace el cálculo diario).
   */
  private estadoTrasCambio(): EstadoCredito {
    const morasPendientes = this.cuotas.some((c) =>
      c.moras.some((m) => m.estado === EstadoMora.PENDIENTE),
    );
    const pagadas = this.cuotas.every((c) => c.estado === EstadoCuota.PAGADA);
    if (pagadas && !morasPendientes) return EstadoCredito.COMPLETADO;

    const atraso =
      morasPendientes ||
      this.cuotas.some((c) => c.estado === EstadoCuota.VENCIDA);
    if (this.estado === EstadoCredito.COMPLETADO) {
      return atraso ? EstadoCredito.EN_MORA : EstadoCredito.ACTIVO;
    }
    if (this.estado === EstadoCredito.EN_MORA && !atraso) {
      return EstadoCredito.ACTIVO;
    }
    return this.estado;
  }
}
