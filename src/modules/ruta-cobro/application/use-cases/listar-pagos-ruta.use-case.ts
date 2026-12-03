import { Inject, Injectable } from '@nestjs/common';
import { RutaCobroNoEncontradaError } from '../../domain/errors/ruta-cobro.errors';
import {
  ResumenPagosRuta,
  resumirPagosRuta,
} from '../../domain/policies/resumen-pagos-ruta.policy';
import {
  RUTA_COBRO_QUERY,
  RutaCobroQueryPort,
} from '../../domain/ports/ruta-cobro-query.port';
import {
  FiltrosPagosRuta,
  PagoDeRuta,
} from '../../domain/read-models/ruta-cobro.read-model';

export type ListarPagosRutaResult = {
  pagos: PagoDeRuta[];
  resumen: ResumenPagosRuta;
};

/** Lo cobrado en una ruta, pago por pago, para cuadrar la caja. */
@Injectable()
export class ListarPagosRutaUseCase {
  constructor(
    @Inject(RUTA_COBRO_QUERY) private readonly consulta: RutaCobroQueryPort,
  ) {}

  async execute(
    input: FiltrosPagosRuta & { rutaId: number },
  ): Promise<ListarPagosRutaResult> {
    const { rutaId, ...filtros } = input;
    const pagos = await this.consulta.findPagos(rutaId, filtros);
    if (!pagos) throw new RutaCobroNoEncontradaError();

    return { pagos, resumen: resumirPagosRuta(pagos) };
  }
}
