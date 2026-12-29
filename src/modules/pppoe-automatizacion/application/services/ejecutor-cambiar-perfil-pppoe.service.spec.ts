import { RelojFijo } from 'src/common/reloj/reloj-fijo';
import { UnidadDeTrabajoEnMemoria } from 'src/common/transaccion/unidad-de-trabajo-en-memoria';
import { EstadoCuentaPppoe } from 'src/modules/pppoe-cliente-cuenta/public/pppoe-cliente-cuenta.types';
import {
  EstadoOperacionPppoe,
  EstadoPasoPppoe,
  TipoOperacionPppoe,
  TipoPasoPppoe,
} from 'src/modules/pppoe-operacion/public/pppoe-operacion.types';

import { PppoeClienteCuentaFacadeFake } from '../../test/fakes/pppoe-cliente-cuenta-facade.fake';
import { PppoeOperacionAuditoriaFake } from '../../test/fakes/pppoe-operacion-auditoria.fake';
import { PppoeOperacionFacadeFake } from '../../test/fakes/pppoe-operacion-facade.fake';
import {
  cuenta,
  operacion,
  paso,
} from '../../test/fakes/pppoe-read-models.fake';
import { EjecutarPppoeOperacionUseCase } from '../use-cases/ejecutar-pppoe-operacion.use-case';
import { EjecutorCambiarPerfilPppoeService } from './ejecutor-cambiar-perfil-pppoe.service';
import { PppoeOperacionStepRunnerService } from './pppoe-operacion-step-runner.service';
import { ReactivacionesPppoeService } from './reactivaciones-pppoe.service';
import { SincronizacionLocalPppoeService } from './sincronizacion-local-pppoe.service';

type Motor = ConstructorParameters<typeof EjecutarPppoeOperacionUseCase>;
type Sync = ConstructorParameters<typeof SincronizacionLocalPppoeService>;
type Ejecutor = ConstructorParameters<typeof EjecutorCambiarPerfilPppoeService>;

const AHORA = new Date('2026-12-29T15:00:00.000Z');
const VIEJO = 'PF20M';
const NUEVO = 'PF40M';

/** Router en memoria: un secret, sus sesiones y los fallos que se le pidan. */
class RouterSimulado {
  perfil = VIEJO;
  perfiles = [VIEJO, NUEVO];
  sesiones = ['*1'];
  /** Con qué perfiles el cliente logra volver a conectar. */
  reconectaCon = [VIEJO, NUEVO];
  cambiosDePerfil: string[] = [];
  cierres = 0;
  /** Deja de responder a partir del primer cierre de sesión. */
  muereAlCerrar = false;
  caido = false;
  private siguiente = 2;

  abrirSesion = () => {
    if (this.caido) return Promise.reject(new Error('sin conexión'));
    const viva = <T>(valor: () => T) =>
      this.caido
        ? Promise.reject<T>(new Error('sin conexión'))
        : Promise.resolve(valor());
    return Promise.resolve({
      buscarSecret: () =>
        viva(() => ({
          encontrado: true,
          secret: { codigoPerfil: this.perfil },
        })),
      existePerfil: (p: string) => viva(() => this.perfiles.includes(p)),
      listarSesionesActivas: () => viva(() => [...this.sesiones]),
      cambiarPerfilSecret: (_u: string, p: string) =>
        viva(() => {
          this.perfil = p;
          this.cambiosDePerfil.push(p);
        }),
      confirmarSecret: (i: { codigoPerfilEsperado: string }) =>
        viva(() => {
          if (i.codigoPerfilEsperado !== this.perfil) {
            throw new Error('perfil distinto');
          }
        }),
      cerrarSesionesActivas: () =>
        viva(() => {
          this.cierres += 1;
          this.sesiones = this.reconectaCon.includes(this.perfil)
            ? [`*${this.siguiente++}`]
            : [];
          if (this.muereAlCerrar) this.caido = true;
        }),
      cerrar: () => Promise.resolve(),
    });
  };
}

describe('Cambio de plan PPPoE', () => {
  let router: RouterSimulado;
  let operaciones: PppoeOperacionFacadeFake;
  let cuentas: PppoeClienteCuentaFacadeFake;
  let planAcceso: number[];
  let planCliente: number[];

  const preparar = (estado = EstadoCuentaPppoe.ACTIVA) => {
    operaciones.agregado = {
      operacion: operacion({
        tipo: TipoOperacionPppoe.CAMBIAR_PERFIL,
        estado: EstadoOperacionPppoe.PENDIENTE,
        perfilHomologacionId: 8,
      }),
      pasos: [
        TipoPasoPppoe.CONECTAR_ROUTER,
        TipoPasoPppoe.BUSCAR_SECRET,
        TipoPasoPppoe.ACTUALIZAR_PERFIL,
        TipoPasoPppoe.REMOVER_SESION_ACTIVA,
        TipoPasoPppoe.CONFIRMAR_SECRET,
      ].map((tipo, i) => paso(i + 1, tipo, EstadoPasoPppoe.PENDIENTE)),
    };
    cuentas.cuenta = cuenta({
      estado,
      secretCreadoEn: AHORA,
      activadoEn: AHORA,
    });
  };

  const ejecutar = () => {
    const acceso = { id: 30, empresaId: 1, clienteId: 50 };
    const accesos = {
      buscarPorId: () => Promise.resolve(acceso),
      cambiarPlan: (i: { servicioInternetId: number }) => {
        planAcceso.push(i.servicioInternetId);
        return Promise.resolve(acceso);
      },
    } as unknown as Motor[10];
    const clientes = {
      cambiarPlan: (i: { servicioInternetId: number }) => {
        planCliente.push(i.servicioInternetId);
        return Promise.resolve();
      },
    } as unknown as Sync[2];
    const perfiles = {
      buscarPorId: (id: number) =>
        Promise.resolve({ id, servicioInternetId: 400 }),
    } as unknown as Sync[3];
    const contexto = {
      resolve: (op: unknown) =>
        Promise.resolve({
          operacion: op,
          cuenta: cuentas.cuenta,
          perfil: { codigoPerfil: NUEVO },
          router: { host: 'r', port: 22, username: 'u', password: 'p' },
          passwordPppoe: null,
        }),
    } as unknown as Motor[2];
    const runner = new PppoeOperacionStepRunnerService(operaciones);
    const sinUso = null as never;

    return new EjecutarPppoeOperacionUseCase(
      new RelojFijo(AHORA),
      operaciones,
      contexto,
      sinUso,
      runner,
      sinUso,
      sinUso,
      sinUso,
      new PppoeOperacionAuditoriaFake(),
      cuentas,
      accesos,
      new SincronizacionLocalPppoeService(
        cuentas,
        accesos,
        clientes,
        perfiles,
        new UnidadDeTrabajoEnMemoria(),
      ),
      new ReactivacionesPppoeService(),
      new EjecutorCambiarPerfilPppoeService(
        router as unknown as Ejecutor[0],
        runner,
        { esperar: () => Promise.resolve() },
      ),
    ).execute({ empresaId: 1, operacionId: 10 });
  };

  const nadaGuardado = () => {
    expect(cuentas.cuenta!.perfilHomologacionId).toBe(4);
    expect(planAcceso).toEqual([]);
    expect(planCliente).toEqual([]);
    // La cuenta sigue como estaba: se puede suspender por mora.
    expect(cuentas.cuenta!.estado).toBe(EstadoCuentaPppoe.ACTIVA);
    expect(cuentas.errores).toEqual([]);
  };

  beforeEach(() => {
    router = new RouterSimulado();
    operaciones = new PppoeOperacionFacadeFake();
    cuentas = new PppoeClienteCuentaFacadeFake();
    planAcceso = [];
    planCliente = [];
  });

  it('conectado: cambia el perfil, ve la reconexión y guarda el plan', async () => {
    preparar();

    const r = await ejecutar();

    expect(r.estadoOperacion).toBe(EstadoOperacionPppoe.EXITOSA);
    expect(r.resultado).toEqual({
      perfilAnterior: VIEJO,
      perfilNuevo: NUEVO,
      reconexion: 'CONFIRMADA',
    });
    expect(router.perfil).toBe(NUEVO);
    expect(cuentas.cuenta!.perfilHomologacionId).toBe(8);
    expect(planAcceso).toEqual([400]);
    expect(planCliente).toEqual([400]);
  });

  it('suspendido y sin sesión: cambia el perfil sin cortar nada', async () => {
    preparar(EstadoCuentaPppoe.SUSPENDIDA);
    router.sesiones = [];

    const r = await ejecutar();

    expect(r.resultado).toMatchObject({ reconexion: 'SIN_SESION' });
    expect(r.estadoCuenta).toBe(EstadoCuentaPppoe.SUSPENDIDA);
    expect(router.cierres).toBe(0);
    expect(planCliente).toEqual([400]);
  });

  it('el router no tiene el perfil: no toca nada', async () => {
    preparar();
    router.perfiles = [VIEJO];

    const r = await ejecutar();

    expect(r).toMatchObject({
      estadoOperacion: EstadoOperacionPppoe.FALLIDA,
      errorCodigo: 'PPPOE_PERFIL_NO_EXISTE_EN_ROUTER',
    });
    expect(router.cambiosDePerfil).toEqual([]);
    expect(router.cierres).toBe(0);
    nadaGuardado();
  });

  it('no vuelve a conectar: restaura el perfil anterior', async () => {
    preparar();
    router.reconectaCon = [VIEJO];

    const r = await ejecutar();

    expect(r).toMatchObject({
      estadoOperacion: EstadoOperacionPppoe.FALLIDA,
      errorCodigo: 'PPPOE_SIN_RECONEXION',
      reintentable: false,
    });
    expect(r.errorMensaje).toContain('Se restauró el perfil anterior');
    expect(router.cambiosDePerfil).toEqual([NUEVO, VIEJO]);
    expect(router.perfil).toBe(VIEJO);
    // Se vuelve a cerrar la sesión para que entre con el perfil restaurado.
    expect(router.cierres).toBe(2);
    expect(router.sesiones).toHaveLength(1);
    nadaGuardado();
  });

  it('se pierde el router tras cerrar la sesión: queda PARCIAL sin dañar la cuenta', async () => {
    preparar();
    router.muereAlCerrar = true;

    const r = await ejecutar();

    expect(r).toMatchObject({
      estadoOperacion: EstadoOperacionPppoe.PARCIAL,
      errorCodigo: 'PPPOE_CAMBIO_SIN_RESTAURAR',
    });
    nadaGuardado();
  });

  it('el router ya tenía el perfil (cambio a medias): solo guarda en el CRM', async () => {
    preparar();
    router.perfil = NUEVO;

    const r = await ejecutar();

    expect(r.estadoOperacion).toBe(EstadoOperacionPppoe.EXITOSA);
    expect(router.cambiosDePerfil).toEqual([]);
    expect(planCliente).toEqual([400]);
  });
});
