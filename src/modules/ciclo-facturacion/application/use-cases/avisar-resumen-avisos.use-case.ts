import { Inject, Injectable } from '@nestjs/common';
import { AvisoCiclo } from '../../domain/enums/aviso-ciclo.enum';
import {
  AVISOS_OFICINA,
  AvisosOficinaPort,
  TotalesAvisos,
} from '../ports/avisos-oficina.port';

export type AvisarResumenAvisosInput = {
  aviso: AvisoCiclo;
  fechaOperativa: string;
  totales: TotalesAvisos;
};

/** Un solo aviso a la oficina por etapa de avisos, con todas las zonas (59). */
@Injectable()
export class AvisarResumenAvisosUseCase {
  constructor(
    @Inject(AVISOS_OFICINA) private readonly avisos: AvisosOficinaPort,
  ) {}

  async execute(input: AvisarResumenAvisosInput): Promise<void> {
    if (input.totales.zonas === 0) return;
    await this.avisos.avisos(input.aviso, input.fechaOperativa, input.totales);
  }
}
