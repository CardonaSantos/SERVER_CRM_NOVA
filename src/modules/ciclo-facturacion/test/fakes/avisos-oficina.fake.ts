import {
  AvisosOficinaPort,
  TotalesGeneracion,
} from '../../application/ports/avisos-oficina.port';

export class AvisosOficinaFake implements AvisosOficinaPort {
  readonly generaciones: { fecha: string; totales: TotalesGeneracion }[] = [];

  generacion(fecha: string, totales: TotalesGeneracion): Promise<void> {
    this.generaciones.push({ fecha, totales });
    return Promise.resolve();
  }
}
