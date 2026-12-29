import { EstadoCuentaPppoe } from 'src/modules/pppoe-cliente-cuenta/public/pppoe-cliente-cuenta.types';
import { TipoOperacionPppoe } from 'src/modules/pppoe-operacion/public/pppoe-operacion.types';

import { ResolverContextoEjecucionPppoeService } from '../services/resolver-contexto-ejecucion-pppoe.service';
import { PppoeClienteCuentaFacadeFake } from '../../test/fakes/pppoe-cliente-cuenta-facade.fake';
import { PppoeOperacionAuditoriaFake } from '../../test/fakes/pppoe-operacion-auditoria.fake';
import { cuenta, operacion } from '../../test/fakes/pppoe-read-models.fake';
import { CrearYEjecutarCambioPlanPppoeUseCase } from './crear-y-ejecutar-cambio-plan-pppoe.use-case';

type Puertos = ConstructorParameters<
  typeof CrearYEjecutarCambioPlanPppoeUseCase
>;
type Contexto = ConstructorParameters<
  typeof ResolverContextoEjecucionPppoeService
>;

const AHORA = new Date('2026-12-29T15:00:00.000Z');
const PERFILES = {
  4: { id: 4, mikrotikRouterId: 3, codigoPerfil: 'PF20M', activo: true },
  8: { id: 8, mikrotikRouterId: 3, codigoPerfil: 'PF40M', activo: true },
};

describe('CrearYEjecutarCambioPlanPppoeUseCase', () => {
  let cuentas: PppoeClienteCuentaFacadeFake;
  let creadas: Record<string, unknown>[];
  let hayHomologacion: boolean;
  let ejecutar: jest.Mock;

  const input = {
    empresaId: 1,
    cuentaPppoeId: 20,
    servicioInternetId: 400,
    claveIdempotencia: 'clave-cambio-1',
    motivo: 'Sube de plan',
    actor: { iniciadoPorId: 7 },
  };

  const perfiles = {
    buscarPorId: (id: keyof typeof PERFILES) =>
      Promise.resolve(PERFILES[id] ?? null),
    buscarActivoPorRouterYServicio: () =>
      Promise.resolve(hayHomologacion ? PERFILES[8] : null),
  } as unknown as Puertos[5];

  const caso = () =>
    new CrearYEjecutarCambioPlanPppoeUseCase(
      {
        buscar: () => Promise.resolve(null),
        crear: (datos: Record<string, unknown>) => {
          creadas.push(datos);
          return Promise.resolve({
            creada: true,
            operacion: operacion({ tipo: TipoOperacionPppoe.CAMBIAR_PERFIL }),
          });
        },
      } as unknown as Puertos[0],
      { execute: ejecutar } as unknown as Puertos[1],
      new PppoeOperacionAuditoriaFake(),
      cuentas,
      {
        buscarPorId: () => Promise.resolve({ id: 30, clienteId: 50 }),
      } as unknown as Puertos[4],
      perfiles,
      {
        verificarPlanAsignable: () => Promise.resolve(),
      } as unknown as Puertos[6],
      {
        findById: () =>
          Promise.resolve({ id: 3, host: '10.0.0.1', sshPort: 22 }),
      } as unknown as Puertos[7],
    );

  beforeEach(() => {
    cuentas = new PppoeClienteCuentaFacadeFake();
    cuentas.cuenta = cuenta({
      estado: EstadoCuentaPppoe.ACTIVA,
      secretCreadoEn: AHORA,
    });
    creadas = [];
    hayHomologacion = true;
    ejecutar = jest.fn().mockResolvedValue({});
  });

  it('crea la operación con el perfil de destino y la ejecuta', async () => {
    await caso().execute(input);

    expect(creadas[0]).toMatchObject({
      tipo: TipoOperacionPppoe.CAMBIAR_PERFIL,
      perfilHomologacionId: 8,
      codigoPerfilSnapshot: 'PF40M',
      mikrotikRouterId: 3,
    });
  });

  it('una cuenta en ERROR no cambia de plan', async () => {
    cuentas.cuenta = cuenta({
      estado: EstadoCuentaPppoe.ERROR,
      secretCreadoEn: AHORA,
    });

    await expect(caso().execute(input)).rejects.toThrow('sin errores');
    expect(creadas).toEqual([]);
  });

  it('sin perfil homologado en su router no crea la operación', async () => {
    hayHomologacion = false;

    await expect(caso().execute(input)).rejects.toThrow('perfil homologado');
    expect(creadas).toEqual([]);
  });

  it('el contexto de un cambio usa el perfil de destino, no el actual', async () => {
    const contexto = new ResolverContextoEjecucionPppoeService(
      cuentas,
      perfiles,
      null as unknown as Contexto[2],
      {
        resolve: () => Promise.resolve({ host: '10.0.0.1', port: 22 }),
      } as unknown as Contexto[3],
    );

    const r = await contexto.resolve(
      operacion({
        tipo: TipoOperacionPppoe.CAMBIAR_PERFIL,
        perfilHomologacionId: 8,
        routerHostSnapshot: '10.0.0.1',
        routerPuertoSnapshot: 22,
      }),
    );

    expect(r.perfil.codigoPerfil).toBe('PF40M');
    expect(r.passwordPppoe).toBeNull();
  });
});
