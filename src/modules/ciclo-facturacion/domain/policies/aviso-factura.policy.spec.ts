import { TipoComunicacion } from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';
import {
  claveAvisoFactura,
  mesDeLaFactura,
  variablesAvisoFactura,
} from './aviso-factura.policy';

describe('avisos de factura', () => {
  it('una clave por tipo y factura', () => {
    expect(claveAvisoFactura(TipoComunicacion.FACTURA_GENERADA, 9921)).toBe(
      'FACTURA_GENERADA:factura-9921',
    );
    expect(claveAvisoFactura(TipoComunicacion.RECORDATORIO_1, 9921)).toBe(
      'RECORDATORIO_1:factura-9921',
    );
  });

  it('el mes de pago es el de Guatemala', () => {
    expect(mesDeLaFactura(new Date('2027-03-05T06:00:00Z'), '202703')).toBe(
      'MARZO 2027',
    );
    // 1 de enero a las 03:00 UTC sigue siendo 31 de diciembre en Guatemala.
    expect(mesDeLaFactura(new Date('2028-01-01T03:00:00Z'), '202801')).toBe(
      'DICIEMBRE 2027',
    );
    expect(mesDeLaFactura(null, '202709')).toBe('SEPTIEMBRE 2027');
  });

  it('las variables son nombre, empresa y mes, con los textos de antes', () => {
    expect(
      variablesAvisoFactura({
        nombre: 'Ana',
        apellidos: 'Pérez',
        empresa: 'Empresa Demo',
        fechaPagoEsperada: new Date('2027-03-05T06:00:00Z'),
        periodo: '202703',
      }),
    ).toEqual(['Ana Pérez', 'Empresa Demo', 'MARZO 2027']);
    expect(
      variablesAvisoFactura({
        nombre: ' ',
        apellidos: null,
        empresa: null,
        fechaPagoEsperada: null,
        periodo: '202703',
      }),
    ).toEqual(['Nombre no disponible', 'Nova Sistemas S.A.', 'MARZO 2027']);
  });
});
