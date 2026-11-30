import {
  cicloDeGeneracion,
  diaEnMes,
  tocaEsteDia,
} from './calendario-ciclo.policy';

describe('calendario del ciclo', () => {
  describe('días que el mes no tiene', () => {
    it('cuentan como el último día del mes', () => {
      expect(diaEnMes(31, 2027, 2)).toBe(28);
      expect(diaEnMes(30, 2028, 2)).toBe(29);
      expect(diaEnMes(31, 2027, 4)).toBe(30);
      expect(diaEnMes(15, 2027, 2)).toBe(15);
    });

    it('una zona del 30 toca el 28 de febrero y no el 1 de marzo', () => {
      expect(tocaEsteDia(30, '2027-02-28')).toBe(true);
      expect(tocaEsteDia(30, '2027-03-01')).toBe(false);
      expect(tocaEsteDia(30, '2028-02-29')).toBe(true);
      expect(tocaEsteDia(30, '2027-04-30')).toBe(true);
      expect(tocaEsteDia(31, '2027-04-30')).toBe(true);
    });

    it('un día sin configurar nunca toca', () => {
      expect(tocaEsteDia(null, '2027-03-01')).toBe(false);
      expect(tocaEsteDia(0, '2027-03-01')).toBe(false);
    });
  });

  describe('generación', () => {
    it('el día de generación factura el mes del siguiente día de pago', () => {
      expect(
        cicloDeGeneracion({ diaGeneracion: 1, diaPago: 5 }, '2027-03-01'),
      ).toEqual({
        fechaGeneracion: '2027-03-01',
        periodo: '202703',
        fechaPago: '2027-03-05',
        esDiaDeGeneracion: true,
      });
      expect(
        cicloDeGeneracion({ diaGeneracion: 25, diaPago: 5 }, '2027-03-25'),
      ).toEqual({
        fechaGeneracion: '2027-03-25',
        periodo: '202704',
        fechaPago: '2027-04-05',
        esDiaDeGeneracion: true,
      });
    });

    it('el mismo día de generación y de pago es el mismo mes', () => {
      expect(
        cicloDeGeneracion({ diaGeneracion: 5, diaPago: 5 }, '2027-03-05'),
      ).toMatchObject({ periodo: '202703', fechaPago: '2027-03-05' });
    });

    it('si se perdió el día, se pone al día hasta el día de pago, sin avisar', () => {
      const dias = { diaGeneracion: 25, diaPago: 5 };

      expect(cicloDeGeneracion(dias, '2027-04-03')).toEqual({
        fechaGeneracion: '2027-03-25',
        periodo: '202704',
        fechaPago: '2027-04-05',
        esDiaDeGeneracion: false,
      });
      expect(cicloDeGeneracion(dias, '2027-04-05')).toMatchObject({
        periodo: '202704',
      });
      expect(cicloDeGeneracion(dias, '2027-04-06')).toBeNull();
      expect(cicloDeGeneracion(dias, '2027-03-24')).toBeNull();
    });

    it('zona del 30 en febrero genera el 28 y cruza el año en diciembre', () => {
      expect(
        cicloDeGeneracion({ diaGeneracion: 30, diaPago: 5 }, '2027-02-28'),
      ).toMatchObject({
        fechaGeneracion: '2027-02-28',
        periodo: '202703',
        esDiaDeGeneracion: true,
      });
      expect(
        cicloDeGeneracion({ diaGeneracion: 30, diaPago: 5 }, '2027-12-30'),
      ).toMatchObject({ periodo: '202801', fechaPago: '2028-01-05' });
      expect(
        cicloDeGeneracion({ diaGeneracion: 28, diaPago: 3 }, '2028-01-02'),
      ).toMatchObject({
        fechaGeneracion: '2027-12-28',
        periodo: '202801',
        esDiaDeGeneracion: false,
      });
    });

    it('pago el 31 en un mes corto vence el último día', () => {
      expect(
        cicloDeGeneracion({ diaGeneracion: 15, diaPago: 31 }, '2027-02-15'),
      ).toMatchObject({ periodo: '202702', fechaPago: '2027-02-28' });
    });

    it('sin días válidos no hay ciclo', () => {
      expect(
        cicloDeGeneracion({ diaGeneracion: 0, diaPago: 5 }, '2027-03-01'),
      ).toBeNull();
    });
  });
});
