import { EstadoInstalacionCliente } from '../enums/estado-instalacion-cliente.enum';
import { calcularAccionesOficina } from './acciones-oficina-instalacion.policy';

const gpon = { tecnologia: 'FIBRA_GPON', metodoAutenticacion: 'PPPOE' };
const habilitadas = (...args: Parameters<typeof calcularAccionesOficina>) =>
  Object.entries(calcularAccionesOficina(...args))
    .filter(([, a]) => a.habilitada)
    .map(([nombre]) => nombre);

describe('calcularAccionesOficina', () => {
  it('programada con la prealta pendiente', () => {
    expect(
      habilitadas(EstadoInstalacionCliente.PROGRAMADA, gpon, false),
    ).toEqual([
      'editar',
      'reprogramar',
      'cancelar',
      'eliminar',
      'subirEvidencia',
      'reintentarPrealta',
    ]);
  });

  it('completada con cuenta', () => {
    expect(
      habilitadas(EstadoInstalacionCliente.COMPLETADA, gpon, true),
    ).toEqual(['anular', 'subirEvidencia', 'revelarCredenciales']);
  });
});
