import { UnidadDeTrabajoEnMemoria } from 'src/common/transaccion/unidad-de-trabajo-en-memoria';
import { RelacionContactoCliente } from '../../domain/enums/relacion-contacto-cliente.enum';
import {
  ClienteContactoDatosInvalidosError,
  ClienteContactoNoEncontradoError,
  ClienteContactosLimiteError,
  ClienteEliminadoError,
  ClienteNoEncontradoError,
} from '../../domain/errors/cliente.errors';
import { MAX_CONTACTOS_CLIENTE } from '../../domain/policies/contacto.policy';
import { ClienteContactoRepositoryFake } from '../../test/fakes/cliente-contacto-repository.fake';
import { ClienteRepositoryFake } from '../../test/fakes/cliente-repository.fake';
import { TelefonosClienteService } from '../services/telefonos-cliente.service';
import { ActualizarContactoClienteUseCase } from './actualizar-contacto-cliente.use-case';
import { AgregarContactoClienteUseCase } from './agregar-contacto-cliente.use-case';
import { ListarContactosClienteUseCase } from './listar-contactos-cliente.use-case';
import { QuitarContactoClienteUseCase } from './quitar-contacto-cliente.use-case';

const contacto = {
  nombre: ' Rosa ',
  telefono: '5555-1234',
  relacion: RelacionContactoCliente.FAMILIAR,
  whatsapp: false,
  nota: null,
};

describe('contactos adicionales del cliente', () => {
  let clientes: ClienteRepositoryFake;
  let contactos: ClienteContactoRepositoryFake;
  let listar: ListarContactosClienteUseCase;
  let agregar: AgregarContactoClienteUseCase;
  let actualizar: ActualizarContactoClienteUseCase;
  let quitar: QuitarContactoClienteUseCase;

  beforeEach(() => {
    clientes = new ClienteRepositoryFake();
    clientes.sembrar({ id: 7 });
    contactos = new ClienteContactoRepositoryFake();
    listar = new ListarContactosClienteUseCase(clientes, contactos);
    agregar = new AgregarContactoClienteUseCase(
      clientes,
      contactos,
      new UnidadDeTrabajoEnMemoria(),
      new TelefonosClienteService(clientes, contactos),
    );
    actualizar = new ActualizarContactoClienteUseCase(
      clientes,
      contactos,
      new UnidadDeTrabajoEnMemoria(),
      new TelefonosClienteService(clientes, contactos),
    );
    quitar = new QuitarContactoClienteUseCase(
      clientes,
      contactos,
      new UnidadDeTrabajoEnMemoria(),
      new TelefonosClienteService(clientes, contactos),
    );
  });

  it('agrega un contacto con el texto recortado', async () => {
    const creado = await agregar.execute({ clienteId: 7, contacto });

    expect(creado).toMatchObject({
      clienteId: 7,
      nombre: 'Rosa',
      whatsapp: false,
    });
    expect(await listar.execute({ clienteId: 7 })).toHaveLength(1);
  });

  it('rechaza datos inválidos sin guardar nada', async () => {
    await expect(
      agregar.execute({
        clienteId: 7,
        contacto: { ...contacto, telefono: 'abc' },
      }),
    ).rejects.toThrow(ClienteContactoDatosInvalidosError);
    expect(contactos.filas).toHaveLength(0);
  });

  it('no pasa del máximo por cliente', async () => {
    for (let i = 0; i < MAX_CONTACTOS_CLIENTE; i++) contactos.sembrar(7);

    await expect(agregar.execute({ clienteId: 7, contacto })).rejects.toThrow(
      ClienteContactosLimiteError,
    );
  });

  it('el límite es por cliente', async () => {
    for (let i = 0; i < MAX_CONTACTOS_CLIENTE; i++) contactos.sembrar(8);

    await expect(
      agregar.execute({ clienteId: 7, contacto }),
    ).resolves.toBeDefined();
  });

  it('un cliente inexistente o eliminado no recibe contactos', async () => {
    clientes.sembrar({ id: 9, isEliminado: true });

    await expect(agregar.execute({ clienteId: 99, contacto })).rejects.toThrow(
      ClienteNoEncontradoError,
    );
    await expect(agregar.execute({ clienteId: 9, contacto })).rejects.toThrow(
      ClienteEliminadoError,
    );
    await expect(listar.execute({ clienteId: 99 })).rejects.toThrow(
      ClienteNoEncontradoError,
    );
  });

  it('edita solo lo que llega y deja quitar la nota', async () => {
    const { id } = contactos.sembrar(7, { nota: 'Vive al lado' });

    const editado = await actualizar.execute({
      clienteId: 7,
      contactoId: id,
      cambios: { telefono: '4444 9999', nota: null },
    });

    expect(editado).toMatchObject({
      nombre: 'Rosa',
      telefono: '4444 9999',
      nota: null,
    });
  });

  it('no toca el contacto de otro cliente', async () => {
    const { id } = contactos.sembrar(8);

    await expect(
      actualizar.execute({
        clienteId: 7,
        contactoId: id,
        cambios: { nombre: 'X' },
      }),
    ).rejects.toThrow(ClienteContactoNoEncontradoError);
    await expect(
      quitar.execute({ clienteId: 7, contactoId: id }),
    ).rejects.toThrow(ClienteContactoNoEncontradoError);
    expect(contactos.filas).toHaveLength(1);
  });

  it('quita el contacto', async () => {
    const { id } = contactos.sembrar(7);

    await quitar.execute({ clienteId: 7, contactoId: id });

    expect(contactos.filas).toHaveLength(0);
  });
});
