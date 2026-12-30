import { DestinatariosFake } from '../../test/fakes/mensajeria-cliente.fake';
import { ObtenerTelefonosClienteUseCase } from './obtener-telefonos-cliente.use-case';

describe('números de un cliente para un aviso suelto', () => {
  const pedir = (cambios = {}) => {
    const destinatarios = new DestinatariosFake();
    destinatarios.clientes = [
      {
        id: 1,
        telefono: '5555-0001,55550002,55550001',
        eliminado: false,
        whatsappActivo: true,
        enviarRecordatorio: false,
        ...cambios,
      },
    ];
    return new ObtenerTelefonosClienteUseCase(destinatarios).execute({
      clienteId: 1,
    });
  };

  it('todos los que reciben mensajes, sin repetir', async () => {
    await expect(pedir()).resolves.toEqual(['50255550001', '50255550002']);
  });

  it.each([{ whatsappActivo: false }, { eliminado: true }, { telefono: null }])(
    'ninguno: %o',
    async (cambios) => {
      await expect(pedir(cambios)).resolves.toEqual([]);
    },
  );
});
