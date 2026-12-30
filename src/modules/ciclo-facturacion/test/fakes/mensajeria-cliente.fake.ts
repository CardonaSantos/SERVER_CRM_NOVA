import {
  EncolarComunicacionInput,
  EncolarComunicacionResult,
  MensajeriaClienteFacadePort,
} from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.facade.port';
import { EstadoComunicacionReadModel } from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';

/** Cola falsa: una comunicación por clave y nunca envía. */
export class MensajeriaClienteFake implements MensajeriaClienteFacadePort {
  telefonosDeCliente(): Promise<string[]> {
    return Promise.resolve([]);
  }

  readonly encoladas: EncolarComunicacionInput[] = [];
  private readonly claves = new Map<string, number>();

  normalizarTelefonos(crudos: Array<string | null | undefined>): string[] {
    return crudos.filter((t): t is string => !!t);
  }

  enviarPlantilla(): Promise<{ mensajeId: string | null }> {
    return Promise.reject(new Error('El ciclo no envía mensajes directos.'));
  }

  encolarComunicacion(
    input: EncolarComunicacionInput,
  ): Promise<EncolarComunicacionResult> {
    const existente = this.claves.get(input.claveIdempotencia);
    if (existente) {
      return Promise.resolve({ comunicacionId: existente, creada: false });
    }
    this.encoladas.push(input);
    this.claves.set(input.claveIdempotencia, this.encoladas.length);
    return Promise.resolve({
      comunicacionId: this.encoladas.length,
      creada: true,
    });
  }

  enviarAhora(): Promise<void> {
    return Promise.reject(new Error('El ciclo no envía en el momento.'));
  }

  obtenerEstadoComunicacion(): Promise<EstadoComunicacionReadModel | null> {
    return Promise.resolve(null);
  }
}
