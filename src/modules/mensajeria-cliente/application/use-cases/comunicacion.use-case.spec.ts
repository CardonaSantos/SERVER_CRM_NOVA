import { RelojFijo } from 'src/common/reloj/reloj-fijo';
import {
  EstadoComunicacion,
  MotivoComunicacion,
  TipoComunicacion,
} from '../../domain/enums/comunicacion.enum';
import {
  ComunicacionClaveEnUsoError,
  MensajeriaProveedorNoDisponibleError,
  MensajeriaProveedorRechazoError,
  MensajeriaSinConfirmacionError,
} from '../../domain/errors/mensajeria-cliente.errors';
import { ClienteDestinatario } from '../../domain/policies/destinatarios.policy';
import { ComunicacionesFake } from '../../test/fakes/comunicaciones.fake';
import {
  DestinatariosFake,
  ProveedorMensajesFake,
} from '../../test/fakes/mensajeria-cliente.fake';
import { DespacharComunicacionesUseCase } from './despachar-comunicaciones.use-case';
import { EncolarComunicacionUseCase } from './encolar-comunicacion.use-case';
import { HayComunicacionesPorDespacharUseCase } from './hay-comunicaciones-por-despachar.use-case';
import { ObtenerEstadoComunicacionUseCase } from './obtener-estado-comunicacion.use-case';

const AHORA = '2027-03-06T16:00:00.000Z'; // 10:00 de Guatemala

function preparar(envioAutomaticoActivo = true) {
  const reloj = new RelojFijo(AHORA);
  const cola = new ComunicacionesFake();
  const destinatarios = new DestinatariosFake();
  const proveedor = new ProveedorMensajesFake();
  const config = { envioAutomaticoActivo };
  const encolar = new EncolarComunicacionUseCase(cola, reloj);
  const despachar = new DespacharComunicacionesUseCase(
    cola,
    destinatarios,
    proveedor,
    config,
    reloj,
  );
  const hay = new HayComunicacionesPorDespacharUseCase(cola, config, reloj);
  const estado = new ObtenerEstadoComunicacionUseCase(cola);
  const cliente = (id: number, cambios: Partial<ClienteDestinatario> = {}) =>
    destinatarios.clientes.push({
      id,
      telefono: `5000000${id}`,
      eliminado: false,
      whatsappActivo: true,
      enviarRecordatorio: true,
      ...cambios,
    });
  const aviso = (
    clienteId: number,
    tipo = TipoComunicacion.RECORDATORIO_1,
    cambios: { plantilla?: string | null; programadaPara?: Date } = {},
  ) =>
    encolar.execute({
      claveIdempotencia: `${tipo}:factura-${clienteId}`,
      clienteId,
      tipo,
      plantilla: 'recordatorio',
      variables: ['Q150.00'],
      ...cambios,
    });
  const todo = () => despachar.execute({ continuar: () => true });
  return {
    reloj,
    cola,
    proveedor,
    encolar,
    despachar,
    hay,
    estado,
    cliente,
    aviso,
    todo,
  };
}

describe('Cola de comunicaciones', () => {
  it('encolar dos veces la misma clave no crea otra', async () => {
    const { cola, aviso } = preparar();

    const a = await aviso(1);
    const b = await aviso(1);

    expect(a).toEqual({ comunicacionId: 1, creada: true });
    expect(b).toEqual({ comunicacionId: 1, creada: false });
    expect(cola.filas).toHaveLength(1);
  });

  it('la misma clave para otro cliente es un conflicto', async () => {
    const { encolar, aviso } = preparar();
    await aviso(1);

    await expect(
      encolar.execute({
        claveIdempotencia: 'RECORDATORIO_1:factura-1',
        clienteId: 2,
        tipo: TipoComunicacion.RECORDATORIO_1,
        plantilla: 'x',
        variables: [],
      }),
    ).rejects.toBeInstanceOf(ComunicacionClaveEnUsoError);
  });

  it('con el envío automático apagado no toca nada', async () => {
    const { cliente, aviso, todo, hay, proveedor, cola } = preparar(false);
    cliente(1);
    await aviso(1);

    expect(await hay.execute()).toBe(false);
    expect(await todo()).toMatchObject({ apagado: true, enviadas: 0 });
    expect(proveedor.enviados).toEqual([]);
    expect(cola.filas[0].estado).toBe(EstadoComunicacion.PENDIENTE);
  });

  it('una sola comunicación sale en el momento aunque esté programada para después', async () => {
    const { cliente, aviso, despachar, proveedor, cola } = preparar();
    cliente(1);
    cliente(2);
    await aviso(1);
    const { comunicacionId } = await aviso(2, TipoComunicacion.REACTIVACION, {
      programadaPara: new Date('2027-03-07T16:00:00Z'),
    });

    const r = await despachar.execute({
      continuar: () => false,
      comunicacionId,
    });

    expect(r).toMatchObject({ enviadas: 1 });
    expect(proveedor.enviados).toHaveLength(1);
    expect(cola.filas[0].estado).toBe(EstadoComunicacion.PENDIENTE);
    expect(cola.filas[1].estado).toBe(EstadoComunicacion.ENVIADA);
    // Ya tomada: no vuelve a salir.
    expect(
      await despachar.execute({ continuar: () => true, comunicacionId }),
    ).toMatchObject({ enviadas: 0 });
  });

  it('con el envío automático apagado tampoco sale en el momento', async () => {
    const { cliente, aviso, despachar, proveedor } = preparar(false);
    cliente(1);
    const { comunicacionId } = await aviso(1, TipoComunicacion.REACTIVACION);

    await despachar.execute({ continuar: () => true, comunicacionId });

    expect(proveedor.enviados).toEqual([]);
  });

  it('envía lo vencido con la plantilla y variables guardadas; lo futuro espera', async () => {
    const { reloj, cliente, aviso, todo, hay, proveedor, estado } = preparar();
    cliente(1);
    cliente(2);
    await aviso(1);
    reloj.avanzar({ minutos: 1 });
    await aviso(2, TipoComunicacion.DIA_PAGO, {
      programadaPara: new Date('2027-03-07T16:00:00Z'),
    });

    expect(await hay.execute()).toBe(true);
    const r = await todo();

    expect(r).toMatchObject({ enviadas: 1, errores: [] });
    expect(proveedor.enviados).toEqual([
      {
        telefono: '50250000001',
        plantilla: 'recordatorio',
        idioma: 'es',
        variables: ['Q150.00'],
      },
    ]);
    expect(
      await estado.execute({ claveIdempotencia: 'RECORDATORIO_1:factura-1' }),
    ).toMatchObject({ estado: EstadoComunicacion.ENVIADA, intentos: 1 });
    expect(
      await estado.execute({ claveIdempotencia: 'DIA_PAGO:factura-2' }),
    ).toMatchObject({ estado: EstadoComunicacion.PENDIENTE, intentos: 0 });
    expect(await hay.execute()).toBe(false);
  });

  it('omite eliminados, sin recordatorios y sin destino, con su motivo', async () => {
    const { cliente, aviso, todo, cola, proveedor } = preparar();
    cliente(1, { eliminado: true });
    cliente(2, { enviarRecordatorio: false });
    cliente(3, { whatsappActivo: false });
    cliente(4, { telefono: '123' });
    for (const id of [1, 2, 3, 4]) await aviso(id);

    const r = await todo();

    expect(r.omitidas).toBe(4);
    expect(cola.filas.map((f) => f.motivoEstado)).toEqual([
      MotivoComunicacion.CLIENTE_ELIMINADO,
      MotivoComunicacion.CLIENTE_SIN_RECORDATORIOS,
      MotivoComunicacion.WHATSAPP_DESACTIVADO,
      MotivoComunicacion.SIN_TELEFONO_VALIDO,
    ]);
    expect(proveedor.enviados).toEqual([]);
  });

  it('el aviso de mora sale aunque no quiera recordatorios; sin destino queda no entregable', async () => {
    const { cliente, aviso, todo, cola, proveedor } = preparar();
    cliente(1, { enviarRecordatorio: false });
    cliente(2, { telefono: null });
    await aviso(1, TipoComunicacion.AVISO_MORA);
    await aviso(2, TipoComunicacion.AVISO_MORA);

    const r = await todo();

    expect(r).toMatchObject({ enviadas: 1, noEntregables: 1 });
    expect(proveedor.enviados.map((m) => m.telefono)).toEqual(['50250000001']);
    expect(cola.fila(2)).toMatchObject({
      estado: EstadoComunicacion.NO_ENTREGABLE,
      motivoEstado: MotivoComunicacion.SIN_TELEFONO_VALIDO,
      primerIntentoEn: new Date(AHORA),
    });
  });

  it('sin plantilla configurada queda fallida, sin reintento', async () => {
    const { cliente, aviso, todo, cola } = preparar();
    cliente(1);
    await aviso(1, TipoComunicacion.AVISO_MORA, { plantilla: null });

    const r = await todo();

    expect(r.errores).toEqual([
      { comunicacionId: 1, codigo: 'PLANTILLA_NO_CONFIGURADA' },
    ]);
    expect(cola.fila(1).estado).toBe(EstadoComunicacion.FALLIDA);
  });

  it('un rechazo vuelve a la cola en 30 minutos y sale en el siguiente despacho', async () => {
    const { reloj, cliente, aviso, todo, cola, proveedor } = preparar();
    cliente(1);
    await aviso(1);
    proveedor.fallos.set('50250000001', new MensajeriaProveedorRechazoError());

    expect(await todo()).toMatchObject({ reintentos: 1, enviadas: 0 });
    expect(cola.fila(1)).toMatchObject({
      estado: EstadoComunicacion.PENDIENTE,
      intentos: 1,
      errorCodigo: 'MENSAJERIA_PROVEEDOR_RECHAZO',
      programadaPara: new Date('2027-03-06T16:30:00Z'),
    });

    proveedor.fallos.clear();
    reloj.avanzar({ minutos: 29 });
    expect(await todo()).toMatchObject({ enviadas: 0 });
    reloj.avanzar({ minutos: 1 });
    expect(await todo()).toMatchObject({ enviadas: 1 });
    expect(cola.fila(1)).toMatchObject({ intentos: 2, errorCodigo: null });
  });

  it('con varios números basta que uno salga; una respuesta dudosa no se reenvía', async () => {
    const { cliente, aviso, todo, cola, proveedor } = preparar();
    cliente(1, { telefono: '50000001,50000002' });
    cliente(2);
    await aviso(1);
    await aviso(2);
    proveedor.fallos.set('50250000001', new MensajeriaSinConfirmacionError());
    proveedor.fallos.set('50250000002', new MensajeriaProveedorRechazoError());

    const r = await todo();

    // Cliente 1: el 1 dudoso y el 2 rechazado. Cliente 2 (número 50000002): rechazado.
    expect(cola.fila(1)).toMatchObject({
      estado: EstadoComunicacion.SIN_CONFIRMAR,
      destinos: ['50250000001', '50250000002'],
    });
    expect(r).toMatchObject({ sinConfirmar: 1, reintentos: 1 });

    proveedor.fallos.delete('50250000002');
    cliente(3, { telefono: '50000003,50000001' });
    await aviso(3);
    await todo();
    expect(cola.fila(3)).toMatchObject({
      estado: EstadoComunicacion.ENVIADA,
      proveedorMensajeIds: ['m-1'],
    });
  });

  it('si WhatsApp no está disponible, reprograma esa y para el despacho', async () => {
    const { cliente, aviso, todo, cola, proveedor } = preparar();
    cliente(1);
    cliente(2);
    await aviso(1);
    await aviso(2);
    proveedor.fallos.set(
      '50250000001',
      new MensajeriaProveedorNoDisponibleError(),
    );

    const r = await todo();

    expect(r).toMatchObject({ proveedorNoDisponible: true, reintentos: 1 });
    expect(cola.fila(1)).toMatchObject({
      estado: EstadoComunicacion.PENDIENTE,
      destinos: [],
      errorCodigo: 'MENSAJERIA_PROVEEDOR_NO_DISPONIBLE',
    });
    expect(cola.fila(2).estado).toBe(EstadoComunicacion.PENDIENTE);
    expect(proveedor.enviados).toEqual([]);
  });

  it('para en cuanto continuar() dice que no (fuera de la ventana)', async () => {
    const { cliente, aviso, despachar, proveedor } = preparar();
    cliente(1);
    cliente(2);
    await aviso(1);
    await aviso(2);
    let vueltas = 0;

    await despachar.execute({ continuar: () => vueltas++ < 1 });

    expect(proveedor.enviados).toHaveLength(1);
  });

  it('lo que quedó enviándose de un despacho muerto pasa a sin confirmar y no se reenvía', async () => {
    const { reloj, cliente, aviso, todo, cola, proveedor, hay } = preparar();
    cliente(1);
    await aviso(1);
    await cola.tomarSiguiente(reloj.ahora()); // el proceso murió aquí

    reloj.avanzar({ minutos: 9 });
    expect(await hay.execute()).toBe(false);
    reloj.avanzar({ minutos: 2 });
    expect(await hay.execute()).toBe(true);
    const r = await todo();

    expect(r).toMatchObject({
      abandonadas: 1,
      errores: [{ comunicacionId: 1, codigo: 'ENVIO_SIN_CONFIRMAR' }],
    });
    expect(cola.fila(1).estado).toBe(EstadoComunicacion.SIN_CONFIRMAR);
    expect(proveedor.enviados).toEqual([]);
  });
});
