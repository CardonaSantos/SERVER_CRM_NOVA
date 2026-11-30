import {
  AvisosOficinaPort,
  TotalesAvisos,
  TotalesGeneracion,
} from '../../application/ports/avisos-oficina.port';
import { AvisoCiclo } from '../../domain/enums/aviso-ciclo.enum';

export class AvisosOficinaFake implements AvisosOficinaPort {
  readonly generaciones: { fecha: string; totales: TotalesGeneracion }[] = [];

  generacion(fecha: string, totales: TotalesGeneracion): Promise<void> {
    this.generaciones.push({ fecha, totales });
    return Promise.resolve();
  }

  readonly avisosResumidos: {
    aviso: AvisoCiclo;
    fecha: string;
    totales: TotalesAvisos;
  }[] = [];

  avisos(
    aviso: AvisoCiclo,
    fecha: string,
    totales: TotalesAvisos,
  ): Promise<void> {
    this.avisosResumidos.push({ aviso, fecha, totales });
    return Promise.resolve();
  }
}
