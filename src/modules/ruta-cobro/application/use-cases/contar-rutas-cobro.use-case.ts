import { Inject, Injectable } from '@nestjs/common';
import {
  RUTA_COBRO_QUERY,
  RutaCobroQueryPort,
} from '../../domain/ports/ruta-cobro-query.port';
import {
  ContadoresRutaCobro,
  FiltrosContadoresRuta,
} from '../../domain/read-models/ruta-cobro.read-model';

@Injectable()
export class ContarRutasCobroUseCase {
  constructor(
    @Inject(RUTA_COBRO_QUERY) private readonly consulta: RutaCobroQueryPort,
  ) {}

  execute(filtros: FiltrosContadoresRuta): Promise<ContadoresRutaCobro> {
    return this.consulta.contar(filtros);
  }
}
