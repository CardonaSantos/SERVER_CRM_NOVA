import { CobranzaEventosPort } from '../../application/ports/cobranza-eventos.port';

export class CobranzaEventosFake implements CobranzaEventosPort {
  casos: { casoId: number; clienteId: number }[] = [];
  lotes: { loteId: number }[] = [];

  casoCambiado(datos: { casoId: number; clienteId: number }): void {
    this.casos.push(datos);
  }

  loteCambiado(datos: { loteId: number }): void {
    this.lotes.push(datos);
  }
}
