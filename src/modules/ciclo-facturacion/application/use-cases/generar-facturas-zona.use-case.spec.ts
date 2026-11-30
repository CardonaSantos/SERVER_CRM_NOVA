import { DomainError } from 'src/common/hexagonal/domain-error';
import { TipoComunicacion } from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';
import { CicloFacturacionZonaReadModel } from 'src/modules/zona-facturacion/public/zona-facturacion.types';
import { AvisosOficinaFake } from '../../test/fakes/avisos-oficina.fake';
import { CarteraCicloFake } from '../../test/fakes/cartera-ciclo.fake';
import { FacturacionFake } from '../../test/fakes/facturacion.fake';
import { MensajeriaClienteFake } from '../../test/fakes/mensajeria-cliente.fake';
import { TotalesGeneracion } from '../ports/avisos-oficina.port';
import { CicloFacturacionConfig } from '../ports/ciclo-facturacion-config.port';
import { AvisarResumenGeneracionUseCase } from './avisar-resumen-generacion.use-case';
import { GenerarFacturasZonaUseCase } from './generar-facturas-zona.use-case';

class ErrorDePrueba extends DomainError {
  readonly codigo = 'ERROR_DE_PRUEBA';
  readonly tipo = 'CONFLICTO';
  constructor() {
    super('Error de prueba.');
  }
}

const ZONA: CicloFacturacionZonaReadModel = {
  zonaId: 3,
  nombre: 'Zona Norte',
  diaGeneracion: 1,
  diaPago: 5,
  diaRecordatorio1: 3,
  diaRecordatorio2: 4,
  enviarRecordatorio: true,
  enviarAvisoGeneracion: true,
  enviarRecordatorio1: true,
  enviarRecordatorio2: true,
  enviarAvisoPago: true,
};

const CONFIG: CicloFacturacionConfig = {
  plantillaAvisoGeneracion: 'factura_generada',
  plantillaRecordatorio: 'recordatorio',
  plantillaDiaPago: 'dia_pago',
};

type Cambios = {
  zona?: Partial<CicloFacturacionZonaReadModel>;
  config?: Partial<CicloFacturacionConfig>;
  avisar?: boolean;
  continuar?: () => boolean;
};

describe('generar facturas de la zona', () => {
  let cartera: CarteraCicloFake;
  let facturacion: FacturacionFake;
  let cola: MensajeriaClienteFake;

  beforeEach(() => {
    cartera = new CarteraCicloFake();
    facturacion = new FacturacionFake();
    cola = new MensajeriaClienteFake();
    for (const clienteId of [1, 2, 3]) cartera.agregar(3, { clienteId });
  });

  const generar = (cambios: Cambios = {}) =>
    new GenerarFacturasZonaUseCase(cartera, facturacion, cola, {
      ...CONFIG,
      ...cambios.config,
    }).execute({
      zona: { ...ZONA, ...cambios.zona },
      periodo: '202703',
      avisar: cambios.avisar ?? true,
      continuar: cambios.continuar ?? (() => true),
    });

  it('factura a cada cliente del periodo y encola su aviso', async () => {
    const r = await generar();

    expect(facturacion.emisiones).toEqual([
      { clienteId: 1, zonaId: 3, periodo: '202703' },
      { clienteId: 2, zonaId: 3, periodo: '202703' },
      { clienteId: 3, zonaId: 3, periodo: '202703' },
    ]);
    expect(r).toMatchObject({ clientes: 3, emitidas: 3, avisosEncolados: 3 });
    expect(cola.encoladas[0]).toEqual({
      claveIdempotencia: 'FACTURA_GENERADA:factura-1001',
      clienteId: 1,
      tipo: TipoComunicacion.FACTURA_GENERADA,
      plantilla: 'factura_generada',
      variables: ['Cliente Número 1', 'Empresa Demo', 'MARZO 2027'],
      facturaInternetId: 1001,
    });
  });

  it('repetir no duplica facturas ni avisos', async () => {
    await generar();
    const r = await generar();

    expect(r).toMatchObject({
      emitidas: 0,
      yaEmitidas: 3,
      avisosEncolados: 0,
    });
    expect(cola.encoladas).toHaveLength(3);
  });

  it('una factura ya emitida que se debe también se avisa; una pagada no', async () => {
    facturacion.resultados.set(1, 'YA_EMITIDA');
    facturacion.resultados.set(2, 'YA_EMITIDA');
    facturacion.pagadas.add(2);

    const r = await generar();

    expect(r).toMatchObject({
      emitidas: 1,
      yaEmitidas: 2,
      avisosEncolados: 2,
    });
    expect(cola.encoladas.map((c) => c.clienteId)).toEqual([1, 3]);
  });

  it('pagadas por adelantado y no facturables se cuentan, no son errores', async () => {
    facturacion.resultados.set(1, 'PAGADA_POR_ADELANTADO');
    facturacion.resultados.set(2, 'NO_FACTURABLE');

    const r = await generar();

    expect(r).toMatchObject({
      emitidas: 1,
      pagadasPorAdelantado: 1,
      noFacturables: 1,
      avisosEncolados: 1,
      errores: [],
    });
  });

  it('sin aviso si la zona o el cliente no lo aceptan, o fuera del día de generación', async () => {
    cartera.agregar(3, { clienteId: 4, enviarRecordatorio: false });
    expect(await generar()).toMatchObject({ emitidas: 4, avisosEncolados: 3 });

    const sinAviso: Cambios[] = [
      { zona: { enviarRecordatorio: false } },
      { zona: { enviarAvisoGeneracion: false } },
      { avisar: false },
    ];
    for (const cambios of sinAviso) {
      cola = new MensajeriaClienteFake();
      facturacion = new FacturacionFake();
      expect(await generar(cambios)).toMatchObject({
        emitidas: 4,
        avisosEncolados: 0,
        sinPlantilla: false,
      });
    }
  });

  it('sin plantilla factura igual y no encola nada', async () => {
    const r = await generar({ config: { plantillaAvisoGeneracion: null } });

    expect(r).toMatchObject({
      emitidas: 3,
      avisosEncolados: 0,
      sinPlantilla: true,
    });
    expect(cola.encoladas).toEqual([]);
  });

  it('un error con un cliente se anota con su código y sigue', async () => {
    facturacion.errores.set(2, new ErrorDePrueba());
    facturacion.errores.set(3, new Error('base caída'));

    const r = await generar();

    expect(r.emitidas).toBe(1);
    expect(r.errores).toEqual([
      { referencia: 'cliente-2', codigo: 'ERROR_DE_PRUEBA' },
      { referencia: 'cliente-3', codigo: 'ERROR_INTERNO' },
    ]);
  });

  it('para en cuanto se pierde el candado o la ventana', async () => {
    let vueltas = 0;
    const r = await generar({ continuar: () => vueltas++ < 1 });

    expect(r).toMatchObject({ clientes: 1, emitidas: 1, interrumpida: true });
  });

  it('el resumen a la oficina sale solo si se trabajó alguna zona', async () => {
    const avisos = new AvisosOficinaFake();
    const resumen = new AvisarResumenGeneracionUseCase(avisos);
    const totales: TotalesGeneracion = {
      zonas: 0,
      clientes: 0,
      emitidas: 0,
      yaEmitidas: 0,
      pagadasPorAdelantado: 0,
      noFacturables: 0,
      avisosEncolados: 0,
      errores: 0,
      sinPlantilla: false,
    };

    await resumen.execute({ fechaOperativa: '2027-03-01', totales });
    await resumen.execute({
      fechaOperativa: '2027-03-01',
      totales: { ...totales, zonas: 2, emitidas: 40 },
    });

    expect(avisos.generaciones).toHaveLength(1);
    expect(avisos.generaciones[0].totales).toMatchObject({
      zonas: 2,
      emitidas: 40,
    });
  });
});
