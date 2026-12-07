import { crearResultadoPaginado } from 'src/common/hexagonal/paginacion';

import { EstadoCredito, EstadoCuota } from '../../domain/enums/credito.enum';
import {
  CreditoClienteNoEncontradoError,
  CreditoNoEncontradoError,
} from '../../domain/errors/credito.errors';
import { CalificacionQueryPort } from '../../domain/ports/calificacion-query.port';
import { CreditoQueryPort } from '../../domain/ports/credito-query.port';
import { CreditoConPagos } from '../../domain/read-models/credito.read-model';
import { CalificarClienteUseCase } from './calificar-cliente.use-case';
import { ContarCreditosUseCase } from './contar-creditos.use-case';
import { ListarCreditosUseCase } from './listar-creditos.use-case';
import { ObtenerCreditoUseCase } from './obtener-credito.use-case';

const credito = (id: number): CreditoConPagos =>
  ({
    id,
    clienteId: 5,
    estado: EstadoCredito.ACTIVO,
    cuotas: [
      {
        id: 1,
        numeroCuota: 1,
        fechaVenc: new Date('2027-01-10T06:00:00.000Z'),
        montoCapital: 80,
        montoInteres: 20,
        montoTotal: 100,
        montoPagado: 30,
        estado: EstadoCuota.PARCIAL,
        moras: [],
      },
    ],
    pagos: [],
  }) as unknown as CreditoConPagos;

function consulta(parcial: Partial<CreditoQueryPort>): CreditoQueryPort {
  return parcial as CreditoQueryPort;
}

describe('lectura de créditos', () => {
  it('listar normaliza la página, pasa los filtros y agrega el resumen sin las cuotas', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue(
        crearResultadoPaginado([credito(1)], 1, { page: 1, limit: 10 }),
      );
    const uc = new ListarCreditosUseCase(consulta({ findMany }));

    const r = await uc.execute({
      estados: [EstadoCredito.ACTIVO],
      limit: 500,
      page: 0,
    });

    expect(findMany).toHaveBeenCalledWith(
      { estados: [EstadoCredito.ACTIVO] },
      { page: 1, limit: 100 },
    );
    expect(r.items[0].resumen.saldoPendiente).toBe(70);
    expect('cuotas' in r.items[0]).toBe(false);
  });

  it('contadores: suma el total de los estados', async () => {
    const uc = new ContarCreditosUseCase(
      consulta({
        contarPorEstado: jest.fn().mockResolvedValue({
          ACTIVO: 3,
          EN_MORA: 2,
          COMPLETADO: 1,
          CANCELADO: 0,
        }),
      }),
    );
    expect((await uc.execute({})).total).toBe(6);
  });

  it('detalle: 404 si no existe', async () => {
    const uc = new ObtenerCreditoUseCase(
      consulta({ findById: jest.fn().mockResolvedValue(null) }),
    );
    await expect(uc.execute(9)).rejects.toBeInstanceOf(
      CreditoNoEncontradoError,
    );
  });

  it('detalle: trae cuotas, pagos y resumen', async () => {
    const uc = new ObtenerCreditoUseCase(
      consulta({ findById: jest.fn().mockResolvedValue(credito(2)) }),
    );
    const r = await uc.execute(2);
    expect(r.cuotas).toHaveLength(1);
    expect(r.resumen.proximaCuota?.saldo).toBe(70);
  });

  it('calificación: 404 si el cliente no existe y calcula si existe', async () => {
    const pagosPorFactura = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce([
        {
          facturaId: 1,
          fechaVencimiento: '2027-01-10',
          fechaPagada: '2027-01-10',
        },
      ]);
    const uc = new CalificarClienteUseCase({
      pagosPorFactura,
    } as CalificacionQueryPort);

    await expect(uc.execute(1)).rejects.toBeInstanceOf(
      CreditoClienteNoEncontradoError,
    );
    const r = await uc.execute(1);
    expect(r.calificacion.facturasEvaluadas).toBe(1);
    expect(r.facturas[0].pagadaATiempo).toBe(true);
  });
});
