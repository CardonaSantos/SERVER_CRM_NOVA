import {
  ClasificacionCliente,
  EstadoCuota,
  EstadoMora,
} from '../enums/credito.enum';
import { CuotaVista } from '../read-models/credito.read-model';
import {
  calificarCliente,
  clasificarPuntaje,
  evaluarPagos,
} from './calificacion-cliente.policy';
import { resumirCredito } from './resumen-credito.policy';

const cuota = (n: number, p: Partial<CuotaVista> = {}): CuotaVista => ({
  id: n,
  numeroCuota: n,
  fechaVenc: new Date(`2027-0${n}-10T06:00:00.000Z`),
  montoCapital: 80,
  montoInteres: 20,
  montoTotal: 100,
  montoPagado: 0,
  estado: EstadoCuota.PENDIENTE,
  moras: [],
  ...p,
});

describe('resumirCredito', () => {
  it('suma lo que falta, lo pagado y las moras pendientes; elige la próxima cuota', () => {
    const resumen = resumirCredito([
      cuota(2, { estado: EstadoCuota.PARCIAL, montoPagado: 40 }),
      cuota(1, { estado: EstadoCuota.PAGADA, montoPagado: 100 }),
      cuota(3, {
        estado: EstadoCuota.VENCIDA,
        moras: [
          {
            id: 1,
            diasMora: 5,
            interes: 7.5,
            estado: EstadoMora.PENDIENTE,
            calculadoEn: new Date(),
            pagadoEn: null,
          },
          {
            id: 2,
            diasMora: 2,
            interes: 3,
            estado: EstadoMora.PAGADA,
            calculadoEn: new Date(),
            pagadoEn: new Date(),
          },
        ],
      }),
    ]);

    expect(resumen).toMatchObject({
      saldoPendiente: 167.5,
      pagado: 140,
      moraPendiente: 7.5,
      cuotasPagadas: 1,
      cuotasVencidas: 1,
    });
    expect(resumen.proximaCuota).toMatchObject({ numeroCuota: 2, saldo: 60 });
  });

  it('sin cuotas pendientes no hay próxima cuota', () => {
    const resumen = resumirCredito([
      cuota(1, { estado: EstadoCuota.PAGADA, montoPagado: 100 }),
    ]);
    expect(resumen.proximaCuota).toBeNull();
    expect(resumen.saldoPendiente).toBe(0);
  });
});

describe('calificación del cliente', () => {
  const pago = (id: number, vence: string, pagada: string) => ({
    facturaId: id,
    fechaVencimiento: vence,
    fechaPagada: pagada,
  });

  it('perdona 3 días de atraso y marca el adelanto en positivo', () => {
    const [a, b, c] = evaluarPagos([
      pago(1, '2027-01-10', '2027-01-08'),
      pago(2, '2027-02-10', '2027-02-13'),
      pago(3, '2027-03-10', '2027-03-14'),
    ]);
    expect(a).toMatchObject({ diferenciaDias: 2, pagadaATiempo: true });
    expect(b).toMatchObject({ diferenciaDias: -3, pagadaATiempo: true });
    expect(c).toMatchObject({ diferenciaDias: -4, pagadaATiempo: false });
  });

  it('un cliente puntual es confiable', () => {
    const facturas = evaluarPagos(
      [1, 2, 3, 4, 5, 6].map((n) => pago(n, `2027-0${n}-10`, `2027-0${n}-10`)),
    );
    const r = calificarCliente(facturas);
    expect(r).toMatchObject({
      facturasEvaluadas: 6,
      puntualidadPct: 100,
      aTiempoRecientes: 6,
      puntaje: 100,
      clasificacion: ClasificacionCliente.CONFIABLE,
    });
  });

  it('un cliente que siempre paga con mucho atraso no es aprobable', () => {
    const facturas = evaluarPagos(
      [1, 2, 3].map((n) => pago(n, `2027-0${n}-01`, `2027-0${n}-28`)),
    );
    const r = calificarCliente(facturas);
    expect(r.puntualidadPct).toBe(0);
    expect(r.medianaAtrasoDias).toBe(27);
    expect(r.clasificacion).toBe(ClasificacionCliente.NO_APROBABLE);
  });

  it('sin facturas pagadas el puntaje no inventa buena nota', () => {
    const r = calificarCliente([]);
    expect(r.facturasEvaluadas).toBe(0);
    expect(r.puntualidadPct).toBe(0);
  });

  it('los cortes de clasificación', () => {
    expect(clasificarPuntaje(80)).toBe(ClasificacionCliente.CONFIABLE);
    expect(clasificarPuntaje(79)).toBe(ClasificacionCliente.RIESGO_MEDIO);
    expect(clasificarPuntaje(60)).toBe(ClasificacionCliente.RIESGO_MEDIO);
    expect(clasificarPuntaje(40)).toBe(ClasificacionCliente.RIESGO_ALTO);
    expect(clasificarPuntaje(39)).toBe(ClasificacionCliente.NO_APROBABLE);
  });
});
