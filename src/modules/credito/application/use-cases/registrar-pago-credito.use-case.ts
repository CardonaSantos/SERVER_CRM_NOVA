import { Inject, Injectable } from '@nestjs/common';

import { inicioDiaNegocio } from 'src/common/reloj/fecha-negocio';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';

import { EstadoCredito, EstadoCuota } from '../../domain/enums/credito.enum';
import { CreditoNoEncontradoError } from '../../domain/errors/credito.errors';
import {
  CREDITO_COBRO_REPOSITORY,
  CreditoCobroRepositoryPort,
} from '../../domain/ports/credito-cobro-repository.port';

export type RegistrarPagoCreditoInput = {
  creditoId: number;
  cuotaId: number;
  /** Quetzales con hasta 2 decimales. */
  monto: number;
  /** Día `YYYY-MM-DD`; sin él, ahora. */
  fechaPago?: string;
  metodoPago: string;
  referencia?: string;
  observacion?: string;
  usuarioId: number;
};

export type PagoRegistrado = {
  pagoId: number;
  montoAplicado: number;
  cuota: {
    id: number;
    montoPagado: number;
    saldo: number;
    estado: EstadoCuota;
  };
  credito: { id: number; estado: EstadoCredito };
};

@Injectable()
export class RegistrarPagoCreditoUseCase {
  constructor(
    @Inject(CREDITO_COBRO_REPOSITORY)
    private readonly cobros: CreditoCobroRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO) private readonly unidad: UnidadDeTrabajoPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  execute(input: RegistrarPagoCreditoInput): Promise<PagoRegistrado> {
    return this.unidad.ejecutar(async () => {
      await this.cobros.bloquear(input.creditoId);
      const credito = await this.cobros.findById(input.creditoId);
      if (!credito) throw new CreditoNoEncontradoError();

      const hoy = this.reloj.fechaOperativa();
      const montoCent = Math.round(input.monto * 100);
      const cambio = credito.registrarPago({
        cuotaId: input.cuotaId,
        montoCent,
        fechaPago: input.fechaPago ?? null,
        hoy,
      });

      const fechaPago =
        !input.fechaPago || input.fechaPago === hoy
          ? this.reloj.ahora()
          : inicioDiaNegocio(input.fechaPago);
      const pagoId = await this.cobros.crearPago({
        creditoId: input.creditoId,
        cuotaId: input.cuotaId,
        montoCent,
        fechaPago,
        metodoPago: input.metodoPago,
        referencia: input.referencia ?? null,
        observacion: input.observacion ?? null,
        registradoPorId: input.usuarioId,
      });
      await this.cobros.guardarCambio(input.creditoId, cambio);

      const cuota = cambio.cuotas[0];
      return {
        pagoId,
        montoAplicado: montoCent / 100,
        cuota: {
          id: cuota.id,
          montoPagado: cuota.pagadoCent / 100,
          saldo: credito.saldoDe(cuota.id) / 100,
          estado: cuota.estado,
        },
        credito: { id: credito.id, estado: cambio.estadoCredito },
      };
    });
  }
}
