import { UnidadDeTrabajoEnMemoria } from 'src/common/transaccion/unidad-de-trabajo-en-memoria';
import { RelacionContactoCliente } from '../../domain/enums/relacion-contacto-cliente.enum';
import { ClienteContactoPrincipalError } from '../../domain/errors/cliente.errors';
import { ClienteContactoRepositoryFake } from '../../test/fakes/cliente-contacto-repository.fake';
import { ClienteRepositoryFake } from '../../test/fakes/cliente-repository.fake';
import { TelefonosClienteService } from '../services/telefonos-cliente.service';
import { ActualizarContactoClienteUseCase } from './actualizar-contacto-cliente.use-case';
import { AgregarContactoClienteUseCase } from './agregar-contacto-cliente.use-case';
import { MarcarContactoPrincipalUseCase } from './marcar-contacto-principal.use-case';
import { QuitarContactoClienteUseCase } from './quitar-contacto-cliente.use-case';

const familiar = {
  nombre: 'Rosa',
  telefono: '33331234',
  relacion: RelacionContactoCliente.FAMILIAR,
  whatsapp: false,
  nota: null,
};

describe('número principal del cliente', () => {
  let clientes: ClienteRepositoryFake;
  let contactos: ClienteContactoRepositoryFake;
  let telefonos: TelefonosClienteService;
  let agregar: AgregarContactoClienteUseCase;
  let actualizar: ActualizarContactoClienteUseCase;
  let quitar: QuitarContactoClienteUseCase;
  let marcar: MarcarContactoPrincipalUseCase;

  const ficha = () => clientes.filas.get(7)!;
  const resumen = () =>
    contactos.filas.map((c) => [c.telefono, c.esPrincipal, c.whatsapp]);

  beforeEach(() => {
    clientes = new ClienteRepositoryFake();
    clientes.sembrar({
      id: 7,
      telefono: '55551234',
      contactoReferenciaNombre: 'Ana',
      contactoReferenciaTelefono: '22221234',
    });
    contactos = new ClienteContactoRepositoryFake();
    telefonos = new TelefonosClienteService(clientes, contactos);
    const unidad = new UnidadDeTrabajoEnMemoria();
    agregar = new AgregarContactoClienteUseCase(
      clientes,
      contactos,
      unidad,
      telefonos,
    );
    actualizar = new ActualizarContactoClienteUseCase(
      clientes,
      contactos,
      unidad,
      telefonos,
    );
    quitar = new QuitarContactoClienteUseCase(
      clientes,
      contactos,
      unidad,
      telefonos,
    );
    marcar = new MarcarContactoPrincipalUseCase(
      clientes,
      contactos,
      unidad,
      telefonos,
    );
  });

  it('al sumar un contacto, lo de la ficha pasa antes a contactos', async () => {
    await agregar.execute({ clienteId: 7, contacto: familiar });

    expect(resumen()).toEqual([
      ['55551234', true, true],
      ['22221234', false, false],
      ['33331234', false, false],
    ]);
    expect(ficha().telefono).toBe('55551234');
  });

  it('cambiar de principal apaga el anterior y la ficha copia el nuevo', async () => {
    const nuevo = await agregar.execute({ clienteId: 7, contacto: familiar });

    const lista = await marcar.execute({ clienteId: 7, contactoId: nuevo.id });

    expect(lista[0]).toMatchObject({
      id: nuevo.id,
      esPrincipal: true,
      whatsapp: true,
    });
    expect(resumen()).toContainEqual(['55551234', false, false]);
    expect(ficha().telefono).toBe('33331234');
    expect(ficha().contactoReferenciaTelefono).toBe('22221234');
  });

  it('el principal no se quita', async () => {
    await telefonos.registrarDeFicha((await clientes.findById(7))!);
    const [principal] = await contactos.listar(7);

    await expect(
      quitar.execute({ clienteId: 7, contactoId: principal.id }),
    ).rejects.toThrow(ClienteContactoPrincipalError);
  });

  it('corregir el número principal actualiza la ficha', async () => {
    await telefonos.registrarDeFicha((await clientes.findById(7))!);
    const [principal] = await contactos.listar(7);

    await actualizar.execute({
      clienteId: 7,
      contactoId: principal.id,
      cambios: { telefono: '44441234' },
    });

    expect(ficha().telefono).toBe('44441234');
  });

  it('un número antiguo con formato raro se puede encender y apagar', async () => {
    const { id } = contactos.sembrar(7, {
      telefono: '555512345 casa',
      whatsapp: false,
    });

    await expect(
      actualizar.execute({
        clienteId: 7,
        contactoId: id,
        cambios: { whatsapp: true },
      }),
    ).resolves.toMatchObject({ whatsapp: true, telefono: '555512345 casa' });
  });

  it('quitar o editar la referencia se refleja en la ficha', async () => {
    await telefonos.registrarDeFicha((await clientes.findById(7))!);
    const referencia = contactos.filas.find(
      (c) => c.relacion === RelacionContactoCliente.REFERENCIA,
    )!;

    await actualizar.execute({
      clienteId: 7,
      contactoId: referencia.id,
      cambios: { nombre: 'Ana María' },
    });
    expect(ficha().contactoReferenciaNombre).toBe('Ana María');

    await quitar.execute({ clienteId: 7, contactoId: referencia.id });
    expect(ficha().contactoReferenciaNombre).toBeNull();
    expect(ficha().contactoReferenciaTelefono).toBeNull();
  });

  it('editar el teléfono de la ficha mueve el principal', async () => {
    await telefonos.registrarDeFicha((await clientes.findById(7))!);
    clientes.sembrar({ ...ficha(), telefono: '66661234,77771234' });

    await telefonos.alCambiarTelefono((await clientes.findById(7))!);

    expect(await contactos.listar(7)).toMatchObject([
      { telefono: '66661234', esPrincipal: true },
      { telefono: '22221234' },
      { telefono: '77771234', esPrincipal: false, whatsapp: true },
    ]);
  });
});
