import { ModoCorteZona } from '../enums/modo-corte-zona.enum';
import { ZonaFacturacionModoCorteNoPermitidoError } from '../errors/zona-facturacion.errors';
import {
  exigirRequisitosModoCorte,
  validarCambioModoCorte,
} from './modo-corte.policy';

const { DESACTIVADO, SOLO_LISTA, CON_APROBACION, AUTOMATICO } = ModoCorteZona;

describe('policy de modo de corte', () => {
  it.each([
    [DESACTIVADO, SOLO_LISTA],
    [SOLO_LISTA, CON_APROBACION],
    [CON_APROBACION, AUTOMATICO],
    [AUTOMATICO, DESACTIVADO],
    [AUTOMATICO, SOLO_LISTA],
    [SOLO_LISTA, SOLO_LISTA],
  ])('permite %s → %s', (desde, hasta) => {
    expect(() => validarCambioModoCorte(desde, hasta)).not.toThrow();
  });

  it.each([
    [DESACTIVADO, CON_APROBACION],
    [DESACTIVADO, AUTOMATICO],
    [SOLO_LISTA, AUTOMATICO],
  ])('no salta de %s a %s', (desde, hasta) => {
    expect(() => validarCambioModoCorte(desde, hasta)).toThrow(
      ZonaFacturacionModoCorteNoPermitidoError,
    );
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
