import { leerTarifa } from './tarifas-whatsapp.provider';

describe('tarifas de WhatsApp', () => {
  it('solo acepta un precio mayor que cero', () => {
    expect(leerTarifa(' 0.0625 ')).toBe(0.0625);
    for (const valor of [undefined, '', '  ', '0', '-1', 'gratis']) {
      expect(leerTarifa(valor)).toBeNull();
    }
  });
});
