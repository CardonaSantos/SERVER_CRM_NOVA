import { RelacionContactoCliente } from '../enums/relacion-contacto-cliente.enum';
import {
  claveTelefono,
  planificarPrincipal,
  planificarReferencia,
  separarTelefonos,
} from './telefonos-cliente.policy';

const numeros = (texto: string | null) =>
  separarTelefonos(texto).numeros.map((n) => n.telefono);

describe('separar el campo de teléfono', () => {
  it('deja un número como está escrito', () => {
    for (const texto of ['55551234', '5555-1234', '+502 5555 1234']) {
      expect(separarTelefonos(texto)).toEqual({
        numeros: [{ telefono: texto, nota: null }],
        revisar: [],
      });
    }
  });

  it.each([
    '55551234,44441234',
    '55551234 , 44441234',
    '55551234 / 44441234',
    '55551234;44441234',
    '55551234 y 44441234',
    '55551234 o 44441234',
    '55551234 44441234',
    '55551234-44441234',
    '5555-1234\n4444-1234',
  ])('separa dos números: %j', (texto) => {
    expect(numeros(texto).map(claveTelefono)).toEqual([
      '50255551234',
      '50244441234',
    ]);
    expect(separarTelefonos(texto).revisar).toContain('VARIOS_NUMEROS');
  });

  it('quita el texto que acompaña y guarda el original en la nota', () => {
    expect(separarTelefonos('5555-1234 (mamá)')).toEqual({
      numeros: [
        {
          telefono: '55551234',
          nota: 'En la ficha estaba: 5555-1234 (mamá)',
        },
      ],
      revisar: ['CON_TEXTO'],
    });
  });

  it.each([
    '555512345',
    '5555123',
    '5555/1234',
    '55551234 ext 2',
    '555512344444123',
  ])('lo que no entiende lo copia tal cual: %j', (texto) => {
    expect(separarTelefonos(texto)).toEqual({
      numeros: [{ telefono: texto, nota: null }],
      revisar: ['FORMATO'],
    });
  });

  it('sin número no crea nada', () => {
    expect(separarTelefonos('no tiene')).toEqual({
      numeros: [],
      revisar: ['SIN_NUMERO'],
    });
    expect(separarTelefonos('  ')).toEqual({ numeros: [], revisar: [] });
    expect(numeros(null)).toEqual([]);
  });

  it('no repite el mismo número', () => {
    expect(numeros('5555-1234, 55551234')).toEqual(['5555-1234']);
  });

  it('nunca pierde un destino que hoy recibe mensajes', () => {
    // Hoy: separar por coma, dejar dígitos, ocho = 502, mínimo diez.
    const hoy = (texto: string) =>
      texto
        .split(',')
        .map(claveTelefono)
        .filter((n) => n.length >= 10 && n.length <= 15);
    const despues = (texto: string) => numeros(texto).flatMap(hoy);

    for (const texto of [
      '55551234,44441234',
      '55551234 (casa), 44441234',
      '(502) 5555 1234',
      '5555-1234, 123',
      '+52 1 55 5555 1234',
      '5215555551234',
      'Juan 55551234',
    ]) {
      expect(despues(texto)).toEqual(expect.arrayContaining(hoy(texto)));
    }
  });
});

describe('contactos que faltan', () => {
  it('el primer número es principal y todos reciben mensajes', () => {
    expect(planificarPrincipal('55551234,44441234', []).crear).toMatchObject([
      { telefono: '55551234', esPrincipal: true, whatsapp: true },
      { telefono: '44441234', esPrincipal: false, whatsapp: true },
    ]);
  });

  it('promueve el contacto que ya tiene ese número', () => {
    const plan = planificarPrincipal('5555-1234', [
      {
        id: 4,
        telefono: '55551234',
        relacion: RelacionContactoCliente.FAMILIAR,
        esPrincipal: false,
      },
    ]);

    expect(plan).toMatchObject({ promover: 4, crear: [] });
  });

  it('con principal marcado no hace nada', () => {
    const plan = planificarPrincipal('99999999', [
      {
        id: 4,
        telefono: '55551234',
        relacion: RelacionContactoCliente.TITULAR,
        esPrincipal: true,
      },
    ]);

    expect(plan).toEqual({ promover: null, crear: [], revisar: [] });
  });

  it('la referencia nace sin recibir mensajes', () => {
    const ficha = {
      telefono: null,
      referenciaNombre: 'Rosa',
      referenciaTelefono: '33331234',
    };

    expect(planificarReferencia(ficha, []).crear).toMatchObject({
      nombre: 'Rosa',
      relacion: RelacionContactoCliente.REFERENCIA,
      whatsapp: false,
      esPrincipal: false,
    });
  });

  it('una referencia sin teléfono se queda en la ficha', () => {
    const ficha = {
      telefono: null,
      referenciaNombre: 'Rosa',
      referenciaTelefono: null,
    };

    expect(planificarReferencia(ficha, [])).toEqual({
      crear: null,
      revisar: ['REFERENCIA_SIN_TELEFONO'],
    });
  });
});
