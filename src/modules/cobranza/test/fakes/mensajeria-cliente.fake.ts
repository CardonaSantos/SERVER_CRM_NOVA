import {
  EncolarComunicacionInput,
  EncolarComunicacionResult,
  MensajeriaClienteFacadePort,
} from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.facade.port';
import {
  EstadoComunicacion,
  EstadoComunicacionReadModel,
} from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';

/** Fachada de mensajería falsa: registra lo encolado y nunca envía. */
export class MensajeriaClienteFake implements MensajeriaClienteFacadePort {
  telefonosDeCliente(): Promise<string[]> {
    return Promise.resolve([]);
  }

  encoladas: EncolarComunicacionInput[] = [];
  estados = new Map<string, EstadoComunicacionReadModel>();
  fallarAlEncolar = false;

  normalizarTelefonos(crudos: Array<string | null | undefined>): string[] {
    return crudos.filter((t): t is string => !!t);
  }

  enviarPlantilla(): Promise<{ mensajeId: string | null }> {
    return Promise.reject(new Error('Cobranza no envía mensajes directos.'));
  }

  async encolarComunicacion(
    input: EncolarComunicacionInput,
  ): Promise<EncolarComunicacionResult> {
    if (this.fallarAlEncolar) throw new Error('cola caída');
    this.encoladas.push(input);
    this.estados.set(input.claveIdempotencia, {
      id: this.encoladas.length,
      clienteId: input.clienteId,
      tipo: input.tipo,
      estado: EstadoComunicacion.PENDIENTE,
      motivo: null,
      intentos: 0,
      programadaPara: new Date('2027-03-06T16:00:00Z'),
      primerIntentoEn: null,
      enviadaEn: null,
    });
    return { comunicacionId: this.encoladas.length, creada: true };
  }

  enviadasAhora: number[] = [];

  async enviarAhora(comunicacionId: number): Promise<void> {
    this.enviadasAhora.push(comunicacionId);
  }

  async obtenerEstadoComunicacion(
    clave: string,
  ): Promise<EstadoComunicacionReadModel | null> {
    const e = this.estados.get(clave);
    return e ? { ...e } : null;
  }

  /** Simula lo que hizo el despacho con una comunicación. */
  marcar(
    clave: string,
    estado: EstadoComunicacion,
    fechas: { primerIntentoEn?: Date; enviadaEn?: Date } = {},
  ): void {
    const e = this.estados.get(clave)!;
    this.estados.set(clave, {
      ...e,
      estado,
      primerIntentoEn: fechas.primerIntentoEn ?? e.primerIntentoEn,
      enviadaEn: fechas.enviadaEn ?? e.enviadaEn,
    });
  }
}
