import { Inject, Injectable } from '@nestjs/common';
import {
  AVISOS_OFICINA,
  AvisosOficinaPort,
  TotalesGeneracion,
} from '../ports/avisos-oficina.port';

export type AvisarResumenGeneracionInput = {
  fechaOperativa: string;
  totales: TotalesGeneracion;
};

/** Un solo aviso a la oficina por generación, con todas las zonas trabajadas. */
@Injectable()
export class AvisarResumenGeneracionUseCase {
  constructor(
    @Inject(AVISOS_OFICINA) private readonly avisos: AvisosOficinaPort,
  ) {}

  async execute(input: AvisarResumenGeneracionInput): Promise<void> {
    if (input.totales.zonas === 0) return;
    await this.avisos.generacion(input.fechaOperativa, input.totales);
  }
}
