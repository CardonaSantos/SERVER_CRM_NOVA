import { ComunicacionEntity } from '../entities/comunicacion.entity';
import { TipoComunicacion } from '../enums/comunicacion.enum';

export const COMUNICACION_REPOSITORY = Symbol('COMUNICACION_REPOSITORY');

export type ComunicacionEncolada = {
  id: number;
  clienteId: number;
  tipo: TipoComunicacion;
  /** false si la clave ya existía: se devolvió la guardada, sin cambios. */
  creada: boolean;
};

export interface ComunicacionRepositoryPort {
  /**
   * Guarda la comunicación si su clave no existe. Si existe no la toca y
   * devuelve la guardada. No rompe la transacción del llamador cuando la
   * clave se repite (se une a su unidad de trabajo).
   */
  encolar(comunicacion: ComunicacionEntity): Promise<ComunicacionEncolada>;

  /**
   * Toma la siguiente `PENDIENTE` con `programadaPara <= ahora` (la más
   * antigua primero) y la marca `ENVIANDO`: nadie más la puede tomar. Null si
   * no queda ninguna.
   */
  tomarSiguiente(ahora: Date): Promise<ComunicacionEntity | null>;

  /**
   * Toma esa comunicación si sigue `PENDIENTE` (sin mirar `programadaPara`) y
   * la marca `ENVIANDO`. Null si otro ya la tomó o ya terminó.
   */
  tomarPorId(id: number, ahora: Date): Promise<ComunicacionEntity | null>;

  /**
   * Guarda cómo terminó una comunicación que estaba `ENVIANDO`. false si ya
   * no lo estaba (se dio por abandonada).
   */
  guardarResultado(comunicacion: ComunicacionEntity): Promise<boolean>;

  /**
   * Las que siguen `ENVIANDO` sin cambios desde antes de `limite` pasan a
   * `SIN_CONFIRMAR`. Devuelve sus ids.
   */
  marcarAbandonadas(limite: Date, ahora: Date): Promise<number[]>;

  /** Hay alguna lista para enviar o abandonada a medias. */
  hayPorDespachar(ahora: Date, limiteAbandono: Date): Promise<boolean>;
}
