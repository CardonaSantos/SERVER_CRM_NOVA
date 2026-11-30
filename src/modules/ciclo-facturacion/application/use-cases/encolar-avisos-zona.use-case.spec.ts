import { TipoComunicacion } from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';
import { AvisoCiclo } from '../../domain/enums/aviso-ciclo.enum';
import { FacturaPorRecordar } from '../../domain/read-models/cartera-ciclo.read-model';
import { AvisosOficinaFake } from '../../test/fakes/avisos-oficina.fake';
import { CarteraCicloFake } from '../../test/fakes/cartera-ciclo.fake';
import { MensajeriaClienteFake } from '../../test/fakes/mensajeria-cliente.fake';
import { TotalesAvisos } from '../ports/avisos-oficina.port';
import { CicloFacturacionConfig } from '../ports/ciclo-facturacion-config.port';
import { AvisarResumenAvisosUseCase } from './avisar-resumen-avisos.use-case';
import { EncolarAvisosZonaUseCase } from './encolar-avisos-zona.use-case';

const CONFIG: CicloFacturacionConfig = {
  plantillaAvisoGeneracion: 'factura_generada',
  plantillaRecordatorio: 'recordatorio',
  plantillaDiaPago: 'dia_pago',
};

const factura = (clienteId: number, facturaId: number): FacturaPorRecordar => ({
  clienteId,
  nombre: 'Ana',
  apellidos: 'Pérez',
  facturaId,
  periodo: '202703',
  fechaPagoEsperada: new Date('2027-03-05T06:00:00Z'),
});

describe('encolar avisos de la zona', () => {
  let cartera: CarteraCicloFake;
  let cola: MensajeriaClienteFake;

  beforeEach(() => {
    cartera = new CarteraCicloFake();
    cola = new MensajeriaClienteFake();
    cartera.porRecordar.set(3, [factura(1, 501), factura(2, 502)]);
  });

  const encolar = (
    aviso: AvisoCiclo,
    config: Partial<CicloFacturacionConfig> = {},
    continuar: () => boolean = () => true,
  ) =>
    new EncolarAvisosZonaUseCase(cartera, cola, {
      ...CONFIG,
      ...config,
    }).execute({ zonaId: 3, aviso, continuar });

  it('un recordatorio por factura pendiente con la plantilla y variables de siempre', async () => {
    const r = await encolar(AvisoCiclo.RECORDATORIO_1);

    expect(r).toMatchObject({ facturas: 2, encolados: 2, yaRegistrados: 0 });
    expect(cola.encoladas[0]).toEqual({
      claveIdempotencia: 'RECORDATORIO_1:factura-501',
      clienteId: 1,
      tipo: TipoComunicacion.RECORDATORIO_1,
      plantilla: 'recordatorio',
      variables: ['Ana Pérez', 'Empresa Demo', 'MARZO 2027'],
      facturaInternetId: 501,
    });
  });

  it('el recordatorio 2 usa la misma plantilla y el día de pago la suya', async () => {
    await encolar(AvisoCiclo.RECORDATORIO_2);
    await encolar(AvisoCiclo.DIA_PAGO);

    expect(
      cola.encoladas.map((c) => [c.claveIdempotencia, c.plantilla]),
    ).toEqual([
      ['RECORDATORIO_2:factura-501', 'recordatorio'],
      ['RECORDATORIO_2:factura-502', 'recordatorio'],
      ['DIA_PAGO:factura-501', 'dia_pago'],
      ['DIA_PAGO:factura-502', 'dia_pago'],
    ]);
  });

  it('repetir no encola otra vez el mismo aviso de la misma factura', async () => {
    await encolar(AvisoCiclo.RECORDATORIO_1);
    const r = await encolar(AvisoCiclo.RECORDATORIO_1);

    expect(r).toMatchObject({ encolados: 0, yaRegistrados: 2 });
    expect(cola.encoladas).toHaveLength(2);
  });

  it('sin plantilla no encola nada', async () => {
    expect(
      await encolar(AvisoCiclo.DIA_PAGO, { plantillaDiaPago: null }),
    ).toMatchObject({ facturas: 0, encolados: 0, sinPlantilla: true });
    expect(
      await encolar(AvisoCiclo.RECORDATORIO_1, { plantillaRecordatorio: null }),
    ).toMatchObject({ sinPlantilla: true });
    expect(cola.encoladas).toEqual([]);
  });

  it('un error al encolar se anota con la factura y sigue', async () => {
    const original = cola.encolarComunicacion.bind(cola);
    cola.encolarComunicacion = (input) =>
      input.clienteId === 1
        ? Promise.reject(new Error('cola caída'))
        : original(input);

    const r = await encolar(AvisoCiclo.RECORDATORIO_1);

    expect(r.encolados).toBe(1);
    expect(r.errores).toEqual([
      { referencia: 'factura-501', codigo: 'ERROR_INTERNO' },
    ]);
  });

  it('para en cuanto se pierde el candado o la ventana', async () => {
    let vueltas = 0;
    const r = await encolar(AvisoCiclo.RECORDATORIO_1, {}, () => vueltas++ < 1);

    expect(r).toMatchObject({ facturas: 1, encolados: 1, interrumpida: true });
  });

  it('el resumen sale una vez por etapa y solo si se trabajó alguna zona', async () => {
    const avisos = new AvisosOficinaFake();
    const resumen = new AvisarResumenAvisosUseCase(avisos);
    const totales: TotalesAvisos = {
      zonas: 0,
      facturas: 0,
      encolados: 0,
      yaRegistrados: 0,
      errores: 0,
      sinPlantilla: false,
    };

    await resumen.execute({
      aviso: AvisoCiclo.DIA_PAGO,
      fechaOperativa: '2027-03-05',
      totales,
    });
    await resumen.execute({
      aviso: AvisoCiclo.DIA_PAGO,
      fechaOperativa: '2027-03-05',
      totales: { ...totales, zonas: 3, encolados: 12 },
    });

    expect(avisos.avisosResumidos).toEqual([
      {
        aviso: AvisoCiclo.DIA_PAGO,
        fecha: '2027-03-05',
        totales: { ...totales, zonas: 3, encolados: 12 },
      },
    ]);
  });
});
