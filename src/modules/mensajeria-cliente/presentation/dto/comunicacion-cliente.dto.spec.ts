import { RelojFijo } from 'src/common/reloj/reloj-fijo';
import { ValidacionGlobalPipe } from 'src/common/validacion/validacion-global.pipe';
import { TipoComunicacion } from '../../domain/enums/comunicacion.enum';
import { ComunicacionClienteNoEncontradoError } from '../../domain/errors/mensajeria-cliente.errors';
import { ComunicacionesFake } from '../../test/fakes/comunicaciones.fake';
import { DestinatariosFake } from '../../test/fakes/mensajeria-cliente.fake';
import { ListarComunicacionesClienteQueryDto } from './listar-comunicaciones-cliente-query.dto';
import { ComunicacionClientePresenter } from '../presenters/comunicacion-cliente.presenter';
import { EncolarComunicacionUseCase } from '../../application/use-cases/encolar-comunicacion.use-case';
import { ListarComunicacionesClienteUseCase } from '../../application/use-cases/listar-comunicaciones-cliente.use-case';

describe('Comunicaciones del cliente', () => {
  it('lista las del cliente, la más reciente primero, sin las variables', async () => {
    const cola = new ComunicacionesFake();
    const clientes = new DestinatariosFake();
    clientes.clientes.push({
      id: 4,
      telefono: null,
      eliminado: true,
      whatsappActivo: true,
      enviarRecordatorio: true,
    });
    const encolar = new EncolarComunicacionUseCase(
      cola,
      new RelojFijo('2027-03-06T16:00:00Z'),
    );
    for (const [clave, clienteId] of [
      ['RECORDATORIO_1:factura-1', 4],
      ['RECORDATORIO_1:factura-2', 5],
      ['RECORDATORIO_1:factura-3', 4],
    ] as const) {
      await encolar.execute({
        claveIdempotencia: clave,
        clienteId,
        tipo: TipoComunicacion.RECORDATORIO_1,
        plantilla: 'recordatorio',
        variables: ['Ana', 'Q150.00'],
        facturaInternetId: 9,
      });
    }
    const listar = new ListarComunicacionesClienteUseCase(clientes, cola);

    const r = ComunicacionClientePresenter.listado(
      await listar.execute({ clienteId: 4 }),
    );

    expect(r.meta).toMatchObject({ total: 2, page: 1, limit: 10 });
    expect(r.data.map((c) => c.id)).toEqual([3, 1]);
    expect(r.data[0]).toMatchObject({
      tipo: 'RECORDATORIO_1',
      estado: 'PENDIENTE',
      plantilla: 'recordatorio',
      facturaInternetId: 9,
      programadaPara: '2027-03-06T16:00:00.000Z',
      enviadaEn: null,
    });
    expect(r.data[0]).not.toHaveProperty('variables');
    await expect(listar.execute({ clienteId: 99 })).rejects.toBeInstanceOf(
      ComunicacionClienteNoEncontradoError,
    );
  });

  it('la query acepta tipos, estados y fechas de la URL', async () => {
    const consultar = (query: unknown) =>
      new ValidacionGlobalPipe().transform(query, {
        type: 'query',
        metatype: ListarComunicacionesClienteQueryDto,
      });

    await expect(
      consultar({
        tipos: 'AVISO_MORA',
        estados: ['ENVIADA', 'FALLIDA'],
        desde: '2027-03-01',
        hasta: '2027-03-06',
        limit: '20',
      }),
    ).resolves.toMatchObject({
      tipos: ['AVISO_MORA'],
      estados: ['ENVIADA', 'FALLIDA'],
      limit: 20,
    });
    for (const malo of [
      { tipos: 'OTRO' },
      { estados: ['LEIDA'] },
      { desde: '06/03/2027' },
      { hasta: '2027-02-30' },
      { clienteId: '4' },
    ]) {
      await expect(consultar(malo)).rejects.toBeDefined();
    }
  });
});
