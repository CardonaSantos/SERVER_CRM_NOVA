import {
  EstadoOperacionPppoe,
  TipoOperacionPppoe,
} from 'src/modules/pppoe-operacion/public/pppoe-operacion.types';

import { EstadoCuentaPppoe } from '../../domain/enums/estado-cuenta-pppoe.enum';
import { ObtenerDetalleCuentaPppoeUseCase } from './obtener-detalle-cuenta-pppoe.use-case';

const detalleCon = (tipo: TipoOperacionPppoe) =>
  new ObtenerDetalleCuentaPppoeUseCase({
    findDetailById: () =>
      Promise.resolve({
        estadoCuenta: EstadoCuentaPppoe.ACTIVA,
        secretCreadoEn: new Date('2026-01-01T00:00:00Z'),
        origen: 'ALTA_MANUAL',
        instalaciones: [],
        ultimaOperacion: {
          id: 3,
          tipo,
          estado: EstadoOperacionPppoe.FALLIDA,
          instalacionId: null,
          desinstalacionId: null,
        },
      }),
  } as never).execute({ cuentaPppoeId: 1 });

describe('ObtenerDetalleCuentaPppoeUseCase', () => {
  it('un cambio de plan fallido no bloquea la cuenta ni se reintenta', async () => {
    const { acciones } = await detalleCon(TipoOperacionPppoe.CAMBIAR_PERFIL);

    expect(acciones.suspender.habilitada).toBe(true);
    expect(acciones.darDeBaja.habilitada).toBe(true);
    expect(acciones.cambiarPlan.habilitada).toBe(true);
    expect(acciones.reintentarOperacion.habilitada).toBe(false);
  });

  it('otra operación fallida sigue bloqueando hasta reintentarla', async () => {
    const { acciones } = await detalleCon(
      TipoOperacionPppoe.SUSPENDER_SERVICIO,
    );

    expect(acciones.suspender.habilitada).toBe(false);
    expect(acciones.cambiarPlan.habilitada).toBe(false);
    expect(acciones.reintentarOperacion.habilitada).toBe(true);
  });
});
