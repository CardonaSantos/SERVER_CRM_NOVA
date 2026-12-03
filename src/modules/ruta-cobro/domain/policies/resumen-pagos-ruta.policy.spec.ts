import { resumirPagosRuta } from './resumen-pagos-ruta.policy';

describe('resumen de los pagos de una ruta', () => {
  it('suma por método sin arrastrar decimales y ordena por monto', () => {
    expect(
      resumirPagosRuta([
        { metodoPago: 'DEPOSITO', montoPagado: 20 },
        { metodoPago: 'EFECTIVO', montoPagado: 0.1 },
        { metodoPago: 'EFECTIVO', montoPagado: 100.2 },
      ]),
    ).toEqual({
      cantidad: 3,
      total: 120.3,
      porMetodo: [
        { metodoPago: 'EFECTIVO', cantidad: 2, total: 100.3 },
        { metodoPago: 'DEPOSITO', cantidad: 1, total: 20 },
      ],
    });
  });
});
