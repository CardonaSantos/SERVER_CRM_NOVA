import { DatosContactoCliente } from '../policies/contacto.policy';

export const CLIENTE_CONTACTO_REPOSITORY = Symbol(
  'CLIENTE_CONTACTO_REPOSITORY',
);

export type DatosContactoGuardado = DatosContactoCliente & {
  /** Solo al crear; después se cambia con `marcarPrincipal`. */
  esPrincipal?: boolean;
};

export type ContactoClienteReadModel = DatosContactoCliente & {
  esPrincipal: boolean;
  id: number;
  clienteId: number;
  creadoEn: Date;
  actualizadoEn: Date;
};

export interface ClienteContactoRepositoryPort {
  /** El principal primero y luego del más antiguo al más reciente. */
  listar(clienteId: number): Promise<ContactoClienteReadModel[]>;

  /** Sin contar el principal. */
  contarAdicionales(clienteId: number): Promise<number>;

  /** Solo si el contacto es de ese cliente. */
  findById(
    clienteId: number,
    contactoId: number,
  ): Promise<ContactoClienteReadModel | null>;

  crear(
    clienteId: number,
    datos: DatosContactoGuardado,
  ): Promise<ContactoClienteReadModel>;

  crearVarios(clienteId: number, datos: DatosContactoGuardado[]): Promise<void>;

  /**
   * Cambia cuál es el principal y si recibe mensajes. Antes de marcar otro hay
   * que desmarcar el actual.
   *
   * @throws ClienteContactoPrincipalDuplicadoError si ya hay uno marcado.
   */
  marcarPrincipal(
    contactoId: number,
    esPrincipal: boolean,
    whatsapp: boolean,
  ): Promise<void>;

  actualizar(
    contactoId: number,
    datos: DatosContactoCliente,
  ): Promise<ContactoClienteReadModel>;

  eliminar(contactoId: number): Promise<void>;
}
