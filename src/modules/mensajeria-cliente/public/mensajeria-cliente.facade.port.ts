import {
  EstadoComunicacionReadModel,
  TipoComunicacion,
} from './mensajeria-cliente.types';

export const MENSAJERIA_CLIENTE = Symbol('MENSAJERIA_CLIENTE');

export type EnviarAvisoInput = {
  /** Teléfono ya normalizado con `normalizarTelefonos`. */
  telefono: string;
  /** Nombre de la plantilla aprobada (en español). */
  plantilla: string;
  /** Valores de las variables del cuerpo, en orden. */
  variables: string[];
};

export type EncolarComunicacionInput = {
  /**
   * Identifica la comunicación: `<TIPO>:<referencia>-<id>`
   * (`AVISO_MORA:caso-120`, `FACTURA_GENERADA:factura-9921`).
   */
  claveIdempotencia: string;
  clienteId: number;
  tipo: TipoComunicacion;
  /** Plantilla de WhatsApp; null si no está configurada (queda fallida al despachar). */
  plantilla: string | null;
  /** Valores de las variables del cuerpo, en orden. */
  variables: string[];
  /** Por defecto, ahora. Igual solo sale de 10:00 a 18:00. */
  programadaPara?: Date | null;
  facturaInternetId?: number | null;
  casoMoraId?: number | null;
  renglonCorteId?: number | null;
};

export type EncolarComunicacionResult = {
  comunicacionId: number;
  /** false si la clave ya estaba registrada (no se crea otra). */
  creada: boolean;
};

export interface MensajeriaClienteFacadePort {
  /** Números listos para enviar; no quita repetidos. */
  normalizarTelefonos(crudos: Array<string | null | undefined>): string[];

  /**
   * Números del cliente que reciben mensajes; vacío si apagó WhatsApp o está
   * eliminado.
   */
  telefonosDeCliente(clienteId: number): Promise<string[]>;

  /** Envía un aviso por WhatsApp. Lanza si no se pudo o no se confirmó. */
  enviarPlantilla(
    input: EnviarAvisoInput,
  ): Promise<{ mensajeId: string | null }>;

  /**
   * Registra una comunicación al cliente en la cola; la envía el despacho de la
   * jornada dentro de la ventana (guía de cobranza §5.7). Se une a la unidad de
   * trabajo del llamador. Repetir la clave no crea otra; si la clave ya es de
   * otro cliente u otro tipo lanza `COMUNICACION_CLAVE_EN_USO`.
   */
  encolarComunicacion(
    input: EncolarComunicacionInput,
  ): Promise<EncolarComunicacionResult>;

  /**
   * Envía ya una comunicación encolada (fuera de la unidad de trabajo que la
   * encoló). Con el envío automático apagado o si ya se tomó, no hace nada.
   * Si falla, queda en la cola como cualquier otra. No lanza por WhatsApp.
   */
  enviarAhora(comunicacionId: number): Promise<void>;

  /** En qué quedó una comunicación; null si la clave no existe. */
  obtenerEstadoComunicacion(
    claveIdempotencia: string,
  ): Promise<EstadoComunicacionReadModel | null>;
}
