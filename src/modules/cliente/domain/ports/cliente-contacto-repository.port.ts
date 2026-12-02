import { DatosContactoCliente } from '../policies/contacto.policy';

export const CLIENTE_CONTACTO_REPOSITORY = Symbol(
  'CLIENTE_CONTACTO_REPOSITORY',
);

export type ContactoClienteReadModel = DatosContactoCliente & {
  id: number;
  clienteId: number;
  creadoEn: Date;
  actualizadoEn: Date;
};

export interface ClienteContactoRepositoryPort {
  /** Del más antiguo al más reciente. */
  listar(clienteId: number): Promise<ContactoClienteReadModel[]>;

  contar(clienteId: number): Promise<number>;

  /** Solo si el contacto es de ese cliente. */
  findById(
    clienteId: number,
    contactoId: number,
  ): Promise<ContactoClienteReadModel | null>;

  crear(
    clienteId: number,
    datos: DatosContactoCliente,
  ): Promise<ContactoClienteReadModel>;

  crearVarios(clienteId: number, datos: DatosContactoCliente[]): Promise<void>;

  actualizar(
    contactoId: number,
    datos: DatosContactoCliente,
  ): Promise<ContactoClienteReadModel>;

  eliminar(contactoId: number): Promise<void>;
}
