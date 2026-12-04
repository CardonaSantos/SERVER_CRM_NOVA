import { EstadoOperacionPppoe } from 'src/modules/pppoe-operacion/public/pppoe-operacion.types';

import { ContextoEliminacionPppoe } from '../enums/contexto-eliminacion-pppoe.enum';
import { accionesDeOperacion } from './acciones-operacion-pppoe.policy';

const fallida = {
  estado: EstadoOperacionPppoe.FALLIDA,
  contextoEliminacion: null,
  esUltimoIntento: true,
  cuentaOcupada: false,
};

describe('accionesDeOperacion', () => {
  it('reintenta solo el último intento fallido con la cuenta libre', () => {
    expect(accionesDeOperacion(fallida).reintentar).toEqual({
      habilitada: true,
      motivo: null,
      requiereContrasena: false,
    });
    expect(
      accionesDeOperacion({ ...fallida, esUltimoIntento: false }).reintentar
        .habilitada,
    ).toBe(false);
    expect(
      accionesDeOperacion({ ...fallida, cuentaOcupada: true }).reintentar
        .habilitada,
    ).toBe(false);
  });

  it('la baja manual pide contraseña; ejecutando solo se recupera', () => {
    expect(
      accionesDeOperacion({
        ...fallida,
        contextoEliminacion: ContextoEliminacionPppoe.BAJA_MANUAL,
      }).reintentar.requiereContrasena,
    ).toBe(true);

    const ejecutando = accionesDeOperacion({
      ...fallida,
      estado: EstadoOperacionPppoe.EJECUTANDO,
    });
    expect(ejecutando.recuperar.habilitada).toBe(true);
    expect(ejecutando.reintentar.habilitada).toBe(false);
    expect(ejecutando.cancelar.habilitada).toBe(false);
  });
});
