import { MotivoCierreCasoMora } from '../enums/caso-mora.enum';
import {
  claveReactivacion,
  motivoCierreSuspendido,
  periodoYaGenerado,
  variablesReactivacion,
} from './reactivacion.policy';

const situacion = (cambios = {}) => ({
  clienteId: 1,
  facturacionZonaId: 1,
  eliminado: false,
  desinstalado: false,
  activo: false,
  excluidoDelCorte: false,
  ...cambios,
});

describe('reactivacion.policy', () => {
  it('motivo de cierre de un suspendido', () => {
    expect(motivoCierreSuspendido(null)).toBe(
      MotivoCierreCasoMora.CLIENTE_NO_ELEGIBLE,
    );
    expect(motivoCierreSuspendido(situacion({ eliminado: true }))).toBe(
      MotivoCierreCasoMora.CLIENTE_NO_ELEGIBLE,
    );
    expect(
      motivoCierreSuspendido(situacion({ desinstalado: true, activo: true })),
    ).toBe(MotivoCierreCasoMora.CLIENTE_NO_ELEGIBLE);
    expect(motivoCierreSuspendido(situacion({ activo: true }))).toBe(
      MotivoCierreCasoMora.REACTIVADO,
    );
    expect(motivoCierreSuspendido(situacion())).toBeNull();
  });

  it('periodo ya generado: null antes del día de generación', () => {
    const ciclo = { diaGeneracion: 10, diaPago: 15 };
    expect(periodoYaGenerado(ciclo, '2027-03-09')).toBeNull();
    expect(periodoYaGenerado(ciclo, '2027-03-10')).toBe('202703');
  });

  it('si el día de pago es antes que el de generación, factura el mes siguiente', () => {
    expect(
      periodoYaGenerado({ diaGeneracion: 25, diaPago: 5 }, '2027-03-26'),
    ).toBe('202704');
    expect(
      periodoYaGenerado({ diaGeneracion: 25, diaPago: 5 }, '2027-12-26'),
    ).toBe('202801');
  });

  it('los días 29–31 cuentan como el último día de un mes corto', () => {
    const ciclo = { diaGeneracion: 30, diaPago: 31 };
    expect(periodoYaGenerado(ciclo, '2027-02-27')).toBeNull();
    expect(periodoYaGenerado(ciclo, '2027-02-28')).toBe('202702');
  });

  it('clave y variables del mensaje', () => {
    expect(claveReactivacion(77)).toBe('REACTIVACION:operacion-77');
    expect(variablesReactivacion({ nombre: '' })).toEqual(['cliente']);
  });
});
