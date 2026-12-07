import {
  CreditoCobroEntity,
  CambioCobro,
} from '../entities/credito-cobro.entity';

export const CREDITO_COBRO_REPOSITORY = Symbol('CREDITO_COBRO_REPOSITORY');

export type NuevoPagoCredito = {
  creditoId: number;
  cuotaId: number;
  montoCent: number;
  fechaPago: Date;
  metodoPago: string;
  referencia: string | null;
  observacion: string | null;
  registradoPorId: number;
};

export type PagoParaQuitar = {
  id: number;
  creditoId: number;
  aplicaciones: { cuotaId: number; montoCent: number }[];
};

export interface CreditoCobroRepositoryPort {
  /** Bloquea la fila del crédito hasta cerrar la unidad de trabajo. */
  bloquear(creditoId: number): Promise<void>;
  findById(creditoId: number): Promise<CreditoCobroEntity | null>;
  findPago(pagoId: number): Promise<PagoParaQuitar | null>;
  /** El crédito al que pertenece la mora, o `null` si no existe. */
  findCreditoDeMora(moraId: number): Promise<number | null>;

  crearPago(pago: NuevoPagoCredito): Promise<number>;
  eliminarPago(pagoId: number): Promise<void>;
  marcarMoraPagada(
    moraId: number,
    usuarioId: number,
    cuando: Date,
  ): Promise<void>;
  /** Escribe el monto y el estado de las cuotas tocadas y el estado del crédito. */
  guardarCambio(creditoId: number, cambio: CambioCobro): Promise<void>;
}
