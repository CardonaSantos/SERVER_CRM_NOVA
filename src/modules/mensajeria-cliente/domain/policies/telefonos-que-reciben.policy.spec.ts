import { telefonosQueReciben } from './telefonos-que-reciben.policy';

const contacto = (
  telefono: string,
  whatsapp: boolean,
  esPrincipal = false,
) => ({ telefono, whatsapp, esPrincipal });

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
