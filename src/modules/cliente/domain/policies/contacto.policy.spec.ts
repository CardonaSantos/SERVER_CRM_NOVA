import { ClienteContactoDatosInvalidosError } from '../errors/cliente.errors';
import { RelacionContactoCliente } from '../enums/relacion-contacto-cliente.enum';
import { DatosContactoCliente, normalizarContacto } from './contacto.policy';

const base: DatosContactoCliente = {
  nombre: 'Rosa López',
  telefono: '+502 5555-1234',
  relacion: RelacionContactoCliente.FAMILIAR,
  whatsapp: true,
  nota: null,
};

describe('normalizarContacto', () => {
  it('recorta el texto y deja la nota vacía como sin nota', () => {
    expect(
      normalizarContacto({
        ...base,
        nombre: '  Rosa López ',
        telefono: ' 5555 1234 ',
        nota: '   ',
      }),
    ).toEqual({ ...base, telefono: '5555 1234', nota: null });
  });

  it.each([
    ['sin nombre', { nombre: '   ' }],
    ['nombre muy largo', { nombre: 'a'.repeat(121) }],
    ['teléfono con letras', { telefono: '5555-ABCD' }],
    ['teléfono muy corto', { telefono: '12-34' }],
    ['teléfono muy largo', { telefono: '1'.repeat(21) }],
    ['nota muy larga', { nota: 'x'.repeat(201) }],
  ])('rechaza %s', (_caso, cambio) => {
    expect(() => normalizarContacto({ ...base, ...cambio })).toThrow(
      ClienteContactoDatosInvalidosError,
    );
  });
});
