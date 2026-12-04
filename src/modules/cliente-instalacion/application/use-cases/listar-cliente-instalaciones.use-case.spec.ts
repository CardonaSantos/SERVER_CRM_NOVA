import { EstadoInstalacionCliente } from '../../domain/enums/estado-instalacion-cliente.enum';
import { ClienteInstalacionDatosInvalidosError } from '../../domain/errors/cliente-instalacion.errors';
import { ClienteInstalacionQueryFake } from '../../test/fakes/cliente-instalacion-query.fake';
import { ContarClienteInstalacionesUseCase } from './contar-cliente-instalaciones.use-case';
import { ListarClienteInstalacionesUseCase } from './listar-cliente-instalaciones.use-case';
import { ListarMisInstalacionesAsignadasUseCase } from './listar-mis-instalaciones-asignadas.use-case';

describe('ListarClienteInstalacionesUseCase', () => {
  it('normaliza la paginación y convierte filtros y fechas', async () => {
    const consultas = new ClienteInstalacionQueryFake();
    const useCase = new ListarClienteInstalacionesUseCase(consultas);

    const r = await useCase.execute({
      limit: 500,
      estado: EstadoInstalacionCliente.PROGRAMADA,
      clienteId: 7,
      fechaProgramadaDesde: '2026-11-01T00:00:00Z',
    });

    expect(consultas.paginacionRecibida).toEqual({ page: 1, limit: 100 });
    expect(consultas.filtrosRecibidos).toMatchObject({
      estado: EstadoInstalacionCliente.PROGRAMADA,
      clienteId: 7,
      asesorId: null,
      fechaProgramadaDesde: new Date('2026-11-01T00:00:00Z'),
      fechaProgramadaHasta: null,
    });
    expect(r).toMatchObject({ page: 1, limit: 100, total: 0 });
  });
});

describe('ContarClienteInstalacionesUseCase', () => {
  it('completa los estados sin instalaciones y suma el total', async () => {
    const consultas = new ClienteInstalacionQueryFake();
    consultas.conteo = { PROGRAMADA: 2, COMPLETADA: 3 };

    const r = await new ContarClienteInstalacionesUseCase(consultas).execute({
      tecnicoId: 9,
    });

    expect(consultas.filtrosRecibidos?.tecnicoId).toBe(9);
    expect(r.total).toBe(5);
    expect(r.porEstado.CANCELADA).toBe(0);
  });
});

describe('filtros por día', () => {
  it('un día sin hora cubre el día completo en Guatemala', async () => {
    const consultas = new ClienteInstalacionQueryFake();

    await new ListarClienteInstalacionesUseCase(consultas).execute({
      fechaProgramadaDesde: '2026-12-04',
      fechaProgramadaHasta: '2026-12-04',
    });

    expect(consultas.filtrosRecibidos).toMatchObject({
      fechaProgramadaDesde: new Date('2026-12-04T06:00:00.000Z'),
      fechaProgramadaHasta: new Date('2026-12-05T05:59:59.999Z'),
    });
  });

  it('un día que no existe se rechaza', () => {
    const useCase = new ListarMisInstalacionesAsignadasUseCase(
      new ClienteInstalacionQueryFake(),
    );

    expect(() =>
      useCase.execute({ tecnicoId: 3, fechaProgramadaHasta: '2026-02-30' }),
    ).toThrow(ClienteInstalacionDatosInvalidosError);
  });
});

describe('ListarMisInstalacionesAsignadasUseCase', () => {
  it('pasa el técnico del token y recorta la búsqueda', async () => {
    const consultas = new ClienteInstalacionQueryFake();
    const useCase = new ListarMisInstalacionesAsignadasUseCase(consultas);

    await useCase.execute({
      tecnicoId: 3,
      page: 2,
      limit: 5,
      search: '  perez  ',
    });

    expect(consultas.paginacionRecibida).toEqual({ page: 2, limit: 5 });
    expect(consultas.filtrosAsignadasRecibidos).toMatchObject({
      tecnicoId: 3,
      search: 'perez',
      estado: null,
    });
  });

  it('una búsqueda vacía queda en null', async () => {
    const consultas = new ClienteInstalacionQueryFake();

    await new ListarMisInstalacionesAsignadasUseCase(consultas).execute({
      tecnicoId: 3,
      search: '   ',
    });

    expect(consultas.filtrosAsignadasRecibidos?.search).toBeNull();
  });
});
