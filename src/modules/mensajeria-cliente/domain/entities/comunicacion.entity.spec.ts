import {
  EstadoComunicacion,
  MotivoComunicacion,
  TipoComunicacion,
} from '../enums/comunicacion.enum';
import {
  ComunicacionEstadoInvalidoError,
  ComunicacionInvalidaError,
} from '../errors/mensajeria-cliente.errors';
import {
  claveDespacho,
  siguienteIntento,
  telefonosDeEnvio,
} from '../policies/comunicacion.policy';
import { EncolarComunicacionProps } from '../props/comunicacion.props';
import { ComunicacionEntity } from './comunicacion.entity';

const AHORA = new Date('2027-03-06T16:00:00.000Z'); // 10:00 de Guatemala
const minutos = (n: number) => new Date(AHORA.getTime() + n * 60_000);

const nueva = (
  cambios: Partial<EncolarComunicacionProps> = {},
): EncolarComunicacionProps => ({
  claveIdempotencia: 'RECORDATORIO_1:factura-9',
  clienteId: 4,
  tipo: TipoComunicacion.RECORDATORIO_1,
  plantilla: ' recordatorio ',
  variables: ['Ana', 'Q150.00'],
  ...cambios,
});

/** Como la deja la cola al tomarla. */
const enviando = (cambios: Partial<EncolarComunicacionProps> = {}) => {
  const p = ComunicacionEntity.encolar(nueva(cambios), AHORA).toPrimitives();
  return ComunicacionEntity.hydrate({
    ...p,
    id: 1,
    estado: EstadoComunicacion.ENVIANDO,
  });
};

const intento = { destinos: ['50250000001'], mensajeIds: [] };

describe('ComunicacionEntity', () => {
  it('nace pendiente para ahora, con la plantilla recortada', () => {
    const p = ComunicacionEntity.encolar(nueva(), AHORA).toPrimitives();

    expect(p).toMatchObject({
      estado: EstadoComunicacion.PENDIENTE,
      plantilla: 'recordatorio',
      intentos: 0,
      programadaPara: AHORA,
      destinos: [],
    });
  });

  it('una plantilla vacía se guarda como no configurada', () => {
    expect(
      ComunicacionEntity.encolar(nueva({ plantilla: '  ' }), AHORA).plantilla,
    ).toBeNull();
  });

  it.each([
    ['clave de otro tipo', { claveIdempotencia: 'AVISO_MORA:caso-1' }],
    ['clave sin referencia', { claveIdempotencia: 'RECORDATORIO_1:' }],
    ['clave con espacios', { claveIdempotencia: 'RECORDATORIO_1:factura 9' }],
    ['cliente inválido', { clienteId: 0 }],
    ['demasiadas variables', { variables: Array<string>(21).fill('x') }],
    ['variable muy larga', { variables: ['x'.repeat(1001)] }],
    ['referencia inválida', { casoMoraId: -1 }],
  ])('rechaza %s', (_, cambios) => {
    expect(() => ComunicacionEntity.encolar(nueva(cambios), AHORA)).toThrow(
      ComunicacionInvalidaError,
    );
  });

  it('enviada: guarda números, ids del proveedor y fecha', () => {
    const c = enviando();
    c.registrarEnvio(
      { destinos: ['50250000001', '50250000002'], mensajeIds: ['m-1', null] },
      minutos(1),
    );

    expect(c.toPrimitives()).toMatchObject({
      estado: EstadoComunicacion.ENVIADA,
      intentos: 1,
      enviadaEn: minutos(1),
      primerIntentoEn: minutos(1),
      proveedorMensajeIds: ['m-1'],
    });
  });

  it('un fallo vuelve a la cola con esperas de 30 min, 1 h, 2 h y 4 h; luego queda fallida', () => {
    let c = enviando();
    const esperas: number[] = [];
    let t = 0;
    for (let i = 0; i < 4; i += 1) {
      const estado = c.registrarFallo(
        intento,
        'MENSAJERIA_PROVEEDOR_RECHAZO',
        minutos(t),
      );
      expect(estado).toBe(EstadoComunicacion.PENDIENTE);
      const p = c.toPrimitives();
      esperas.push(
        (p.programadaPara.getTime() - minutos(t).getTime()) / 60_000,
      );
      t = (p.programadaPara.getTime() - AHORA.getTime()) / 60_000;
      // La cola la vuelve a tomar.
      c = ComunicacionEntity.hydrate({
        ...p,
        estado: EstadoComunicacion.ENVIANDO,
      });
    }
    expect(esperas).toEqual([30, 60, 120, 240]);

    expect(
      c.registrarFallo(intento, 'MENSAJERIA_PROVEEDOR_RECHAZO', minutos(t)),
    ).toBe(EstadoComunicacion.FALLIDA);
    expect(c.toPrimitives()).toMatchObject({
      intentos: 5,
      motivoEstado: MotivoComunicacion.REINTENTOS_AGOTADOS,
      errorCodigo: 'MENSAJERIA_PROVEEDOR_RECHAZO',
    });
  });

  it('el aviso de mora se reintenta hasta 24 h después del primer intento y queda no entregable', () => {
    const tipo = TipoComunicacion.AVISO_MORA;
    const primero = AHORA;
    expect(
      siguienteIntento({
        tipo,
        intentos: 9,
        primerIntentoEn: primero,
        ahora: minutos(23 * 60),
      }),
    ).toEqual(minutos(23 * 60 + 240));
    expect(
      siguienteIntento({
        tipo,
        intentos: 9,
        primerIntentoEn: primero,
        ahora: minutos(24 * 60),
      }),
    ).toBeNull();

    const c = enviando({ tipo, claveIdempotencia: 'AVISO_MORA:caso-3' });
    c.registrarFallo(intento, 'X', AHORA);
    const p = c.toPrimitives();
    const otra = ComunicacionEntity.hydrate({
      ...p,
      estado: EstadoComunicacion.ENVIANDO,
    });
    expect(otra.registrarFallo(intento, 'X', minutos(24 * 60))).toBe(
      EstadoComunicacion.NO_ENTREGABLE,
    );
    expect(otra.motivoEstado).toBe(MotivoComunicacion.SIN_ENTREGA_EN_24_HORAS);
  });

  it('sin confirmar, omitida y sin plantilla terminan sin reintento', () => {
    const a = enviando();
    a.registrarSinConfirmar(intento, AHORA);
    expect(a.estado).toBe(EstadoComunicacion.SIN_CONFIRMAR);

    const b = enviando();
    b.omitir(MotivoComunicacion.CLIENTE_SIN_RECORDATORIOS, AHORA);
    expect(b.toPrimitives()).toMatchObject({
      estado: EstadoComunicacion.OMITIDA,
      intentos: 0,
      primerIntentoEn: AHORA,
    });

    const c = enviando();
    c.fallarSinReintento(MotivoComunicacion.PLANTILLA_NO_CONFIGURADA, AHORA);
    expect(c.estado).toBe(EstadoComunicacion.FALLIDA);
  });

  it('solo el aviso de mora queda no entregable', () => {
    expect(() =>
      enviando().marcarNoEntregable(
        MotivoComunicacion.SIN_TELEFONO_VALIDO,
        AHORA,
      ),
    ).toThrow(ComunicacionInvalidaError);
  });

  it('no cambia si no se está enviando', () => {
    const c = ComunicacionEntity.encolar(nueva(), AHORA);

    expect(() => c.registrarEnvio(intento, AHORA)).toThrow(
      ComunicacionEstadoInvalidoError,
    );
  });
});

describe('policy de comunicaciones', () => {
  it('clave del despacho por media hora de Guatemala', () => {
    expect(
      claveDespacho('ENVIO_COBRANZA', new Date('2027-03-06T16:29:59Z')),
    ).toBe('DESPACHAR_COMUNICACIONES:ENVIO_COBRANZA:2027-03-06T10:00');
    expect(
      claveDespacho('ENVIO_FACTURACION', new Date('2027-03-06T23:45:00Z')),
    ).toBe('DESPACHAR_COMUNICACIONES:ENVIO_FACTURACION:2027-03-06T17:30');
    // 00:10 UTC del 7 = 18:10 del 6 en Guatemala.
    expect(
      claveDespacho('ENVIO_COBRANZA', new Date('2027-03-07T00:10:00Z')),
    ).toBe('DESPACHAR_COMUNICACIONES:ENVIO_COBRANZA:2027-03-06T18:00');
  });

  it('teléfonos de envío: normalizados, sin repetidos ni números pegados', () => {
    expect(telefonosDeEnvio('5000-0001, 50000001,5000000150000002')).toEqual([
      '50250000001',
    ]);
    expect(telefonosDeEnvio(null)).toEqual([]);
  });
});
