import {
  telefonoPrincipal,
  telefonosDelCliente,
  telefonosQueReciben,
} from './telefonos-cliente';

const contacto = (
  telefono: string,
  whatsapp: boolean,
  esPrincipal = false,
  relacion = 'TITULAR',
) => ({ nombre: 'Titular', telefono, whatsapp, esPrincipal, relacion });

describe('número principal de un cliente', () => {
  it('es el contacto marcado, no la columna de la ficha', () => {
    expect(
      telefonoPrincipal('99999999,88888888', [
        contacto('55551234', true, true),
      ]),
    ).toBe('55551234');
  });

  it('sin contactos es el primer número de la ficha', () => {
    expect(telefonoPrincipal('55551234, 44441234', [])).toBe('55551234');
    expect(telefonoPrincipal('ver nota', [])).toBe('ver nota');
    expect(telefonoPrincipal('  ', [])).toBeNull();
    expect(telefonoPrincipal(null, [])).toBeNull();
  });
});

describe('números para llamar', () => {
  it('con principal son los contactos, con el principal primero', () => {
    const lista = telefonosDelCliente({ telefono: '99999999' }, [
      contacto('44441234', false),
      contacto('55551234', true, true),
    ]);

    expect(lista.map((c) => c.telefono)).toEqual(['55551234', '44441234']);
  });

  it('sin contactos salen de la ficha, separados y con la referencia', () => {
    const lista = telefonosDelCliente(
      {
        telefono: '55551234,44441234',
        contactoReferenciaNombre: 'Ana',
        contactoReferenciaTelefono: '33331234',
      },
      [],
    );

    expect(lista.map((c) => [c.telefono, c.relacion, c.esPrincipal])).toEqual([
      ['55551234', 'TITULAR', true],
      ['44441234', 'TITULAR', false],
      ['33331234', 'REFERENCIA', false],
    ]);
  });

  it('no repite un número de la ficha que ya es contacto', () => {
    const lista = telefonosDelCliente({ telefono: '5555-1234' }, [
      contacto('55551234', false, false, 'PAGADOR'),
    ]);

    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ relacion: 'PAGADOR', esPrincipal: true });
  });
});

describe('a qué números de un cliente se escribe', () => {
  it('sin contactos usa el de la ficha', () => {
    expect(telefonosQueReciben('55551234,44441234', [])).toBe(
      '55551234,44441234',
    );
    expect(telefonosQueReciben(null, [])).toBeNull();
  });

  it('con principal solo cuentan los contactos encendidos', () => {
    expect(
      telefonosQueReciben('99999999', [
        contacto('55551234', true, true),
        contacto('44441234', false),
        contacto('33331234', true),
      ]),
    ).toBe('55551234,33331234');
  });

  it('con todo apagado no hay a quién escribir', () => {
    expect(
      telefonosQueReciben('55551234', [contacto('55551234', false, true)]),
    ).toBeNull();
  });
});
