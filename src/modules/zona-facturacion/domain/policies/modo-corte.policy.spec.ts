import { ModoCorteZona } from '../enums/modo-corte-zona.enum';
import { ZonaFacturacionModoCorteNoPermitidoError } from '../errors/zona-facturacion.errors';
import {
  exigirRequisitosModoCorte,
  validarCambioModoCorte,
} from './modo-corte.policy';

const { DESACTIVADO, SOLO_LISTA, CON_APROBACION, AUTOMATICO } = ModoCorteZona;

/** Lleva más de un mes en su modo: solo se prueba el escalón. */
const HACE_TIEMPO = {
  modoDesde: new Date('2027-01-01T16:00:00Z'),
  fecha: new Date('2027-03-01T16:00:00Z'),
};

describe('policy de modo de corte', () => {
  it.each([
    [DESACTIVADO, SOLO_LISTA],
    [SOLO_LISTA, CON_APROBACION],
    [CON_APROBACION, AUTOMATICO],
    [AUTOMATICO, DESACTIVADO],
    [AUTOMATICO, SOLO_LISTA],
    [SOLO_LISTA, SOLO_LISTA],
  ])('permite %s → %s', (desde, hasta) => {
    expect(() =>
      validarCambioModoCorte(desde, hasta, HACE_TIEMPO),
    ).not.toThrow();
  });

  it.each([
    [DESACTIVADO, CON_APROBACION],
    [DESACTIVADO, AUTOMATICO],
    [SOLO_LISTA, AUTOMATICO],
  ])('no salta de %s a %s', (desde, hasta) => {
    expect(() => validarCambioModoCorte(desde, hasta, HACE_TIEMPO)).toThrow(
      ZonaFacturacionModoCorteNoPermitidoError,
    );
  });

  it.each([
    ['2027-01-15T16:00:00Z', '2027-02-15T15:59:59Z', false],
    ['2027-01-15T16:00:00Z', '2027-02-15T16:00:00Z', true],
    // Del 31 de enero, el mes se cumple el último día de febrero.
    ['2027-01-31T16:00:00Z', '2027-02-27T16:00:00Z', false],
    ['2027-01-31T16:00:00Z', '2027-02-28T16:00:00Z', true],
    ['2027-12-20T16:00:00Z', '2028-01-20T16:00:00Z', true],
  ])(
    'de SOLO_LISTA sube tras un mes: desde %s, el %s → %s',
    (desde, fecha, permite) => {
      const cambiar = () =>
        validarCambioModoCorte(SOLO_LISTA, CON_APROBACION, {
          modoDesde: new Date(desde),
          fecha: new Date(fecha),
        });
      if (permite) expect(cambiar).not.toThrow();
      else expect(cambiar).toThrow(ZonaFacturacionModoCorteNoPermitidoError);
    },
  );

  it('sin fecha del modo no sube de SOLO_LISTA; bajar siempre se puede', () => {
    const sinFecha = { modoDesde: null, fecha: HACE_TIEMPO.fecha };
    expect(() =>
      validarCambioModoCorte(SOLO_LISTA, CON_APROBACION, sinFecha),
    ).toThrow(ZonaFacturacionModoCorteNoPermitidoError);
    expect(() =>
      validarCambioModoCorte(SOLO_LISTA, DESACTIVADO, sinFecha),
    ).not.toThrow();
    expect(() =>
      validarCambioModoCorte(SOLO_LISTA, SOLO_LISTA, sinFecha),
    ).not.toThrow();
  });

  it('requisitos de cada modo', () => {
    const completo = { facturasVencidasCorte: 2, diasGraciaCorte: 0 };
    const vacio = { facturasVencidasCorte: null, diasGraciaCorte: null };
    const exigir =
      (
        modoCorte: ModoCorteZona,
        datos: typeof completo | typeof vacio,
        plantillas: boolean,
      ) =>
      () =>
        exigirRequisitosModoCorte({ modoCorte, ...datos }, plantillas);

    expect(exigir(DESACTIVADO, vacio, false)).not.toThrow();
    expect(exigir(SOLO_LISTA, vacio, true)).toThrow(
      ZonaFacturacionModoCorteNoPermitidoError,
    );
    expect(exigir(SOLO_LISTA, completo, false)).not.toThrow();
    expect(exigir(AUTOMATICO, completo, false)).toThrow(
      ZonaFacturacionModoCorteNoPermitidoError,
    );
    expect(exigir(AUTOMATICO, completo, true)).not.toThrow();
  });
});
