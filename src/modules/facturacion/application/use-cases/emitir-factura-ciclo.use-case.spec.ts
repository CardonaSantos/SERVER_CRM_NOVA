import { RelojFijo } from 'src/common/reloj/reloj-fijo';
import { UnidadDeTrabajoEnMemoria } from 'src/common/transaccion/unidad-de-trabajo-en-memoria';
import { EstadoFactura } from '../../domain/enums/estado-factura.enum';
import { FacturaInvalidaError } from '../../domain/errors/facturacion.errors';
import {
  BaseFacturacionFake,
  CLIENTE_ACTIVO,
  ClienteFacturableFake,
  CobranzaFake,
} from '../../test/fakes/facturacion.fake';
import { CobranzaDelClienteService } from '../services/cobranza-del-cliente.service';
import { EmitirFacturaCicloUseCase } from './emitir-factura-ciclo.use-case';

const AHORA = new Date('2027-03-01T16:00:00.000Z');

describe('factura del ciclo', () => {
  let base: BaseFacturacionFake;
  let clientes: ClienteFacturableFake;
  let cobranza: CobranzaFake;

  beforeEach(() => {
    base = new BaseFacturacionFake();
    clientes = new ClienteFacturableFake();
    cobranza = new CobranzaFake();
  });

  const emitir = (periodo = '202703', zonaId = 2) =>
    new EmitirFacturaCicloUseCase(
      clientes,
      base.repositorioFacturas,
      new CobranzaDelClienteService(cobranza, base.repositorioFacturas),
      new UnidadDeTrabajoEnMemoria(),
      new RelojFijo(AHORA),
    ).execute({ clienteId: 7, zonaId, periodo });

  it('emite con el cálculo de siempre, sin creador, y recalcula la cobranza', async () => {
    clientes.cliente = { ...CLIENTE_ACTIVO, zona: { id: 2, diaPago: 31 } };

    const r = await emitir('202702');

    expect(r.resultado).toBe('EMITIDA');
    expect(r.factura).toMatchObject({
      seDebe: true,
      fechaPagoEsperada: new Date('2027-02-28T06:00:00.000Z'),
    });
    const [factura] = [...base.facturas.values()];
    expect(factura).toMatchObject({
      periodo: '202702',
      montoPago: 150,
      saldoPendiente: 150,
      estado: EstadoFactura.PENDIENTE,
      creadorId: null,
      facturacionZonaId: 2,
      nombreClienteFactura: 'Ana Pérez',
      detalleFactura:
        'Factura correspondiente a FEBRERO 2027 por Q150.00 | Plan 10',
      creadoEn: AHORA,
    });
    expect(cobranza.bloqueados).toEqual([7]);
    expect(cobranza.actualizaciones).toEqual([
      { clienteId: 7, facturasPendientes: 1 },
    ]);
  });

  it('si ya tiene la factura del periodo, en cualquier zona, la devuelve sin emitir otra', async () => {
    const id = base.sembrarFactura({
      clienteId: 7,
      periodo: '202703',
      facturacionZonaId: 99,
      estado: EstadoFactura.PAGADA,
    });

    const r = await emitir();

    expect(r).toMatchObject({
      resultado: 'YA_EMITIDA',
      factura: { facturaId: id, seDebe: false },
    });
    expect(base.facturas.size).toBe(1);
    expect(cobranza.actualizaciones).toEqual([]);
  });

  it('no emite si pagó por adelantado un periodo posterior', async () => {
    base.sembrarFactura({
      clienteId: 7,
      periodo: '202704',
      estado: EstadoFactura.PAGADA,
    });

    expect(await emitir()).toEqual({
      resultado: 'PAGADA_POR_ADELANTADO',
      factura: null,
    });
    expect(base.facturas.size).toBe(1);
  });

  it('un cliente que ya no se factura o cambió de zona no es un error', async () => {
    clientes.cliente = { ...CLIENTE_ACTIVO, estadoCliente: 'SUSPENDIDO' };
    expect((await emitir()).resultado).toBe('NO_FACTURABLE');

    clientes.cliente = CLIENTE_ACTIVO;
    expect((await emitir('202703', 5)).resultado).toBe('NO_FACTURABLE');

    clientes.cliente = null;
    expect((await emitir()).resultado).toBe('NO_FACTURABLE');
    expect(base.facturas.size).toBe(0);
  });

  it('un periodo mal formado es inválido', async () => {
    await expect(emitir('2027-3')).rejects.toBeInstanceOf(FacturaInvalidaError);
  });
});
