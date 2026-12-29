import { EstadoCuentaPppoe } from '../enums/estado-cuenta-pppoe.enum';
import { estadoAdmiteCambioDePlan } from './cambio-plan-cuenta.policy';

describe('estadoAdmiteCambioDePlan', () => {
  it('solo con el usuario en el router y la cuenta sin errores', () => {
    const admiten = Object.values(EstadoCuentaPppoe).filter(
      estadoAdmiteCambioDePlan,
    );

    expect(admiten.sort()).toEqual(['ACTIVA', 'EN_INSTALACION', 'SUSPENDIDA']);
  });
});
