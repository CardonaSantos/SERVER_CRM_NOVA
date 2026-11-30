import { CasoMoraEntity } from '../entities/caso-mora.entity';
import { EstadoCasoMora } from '../enums/caso-mora.enum';

export const CASO_MORA_REPOSITORY = Symbol('CASO_MORA_REPOSITORY');

export interface CasoMoraRepositoryPort {
  /**
   * Guarda un caso nuevo y lo devuelve con id. Se une a la unidad de trabajo.
   * @throws CobranzaCasoYaAbiertoError si el cliente ya tiene un caso abierto.
   */
  crear(caso: CasoMoraEntity): Promise<CasoMoraEntity>;

  /**
   * Persiste los cambios solo si el caso sigue en `estadoEsperado`.
   * @throws CobranzaCasoEstadoInvalidoError si otro proceso lo cambió.
   */
  guardar(caso: CasoMoraEntity, estadoEsperado: EstadoCasoMora): Promise<void>;

  findById(id: number): Promise<CasoMoraEntity | null>;

  /** Casos ABIERTO y EN_COLA de la zona, del más antiguo al más nuevo. */
  abiertosDeZona(zonaId: number): Promise<CasoMoraEntity[]>;

  /** Todos los casos SUSPENDIDO, de cualquier zona, por id. */
  suspendidos(): Promise<CasoMoraEntity[]>;

  /** De esos clientes, los que ya tienen un caso abierto (en cualquier zona). */
  clientesConCasoAbierto(clienteIds: readonly number[]): Promise<Set<number>>;
}
