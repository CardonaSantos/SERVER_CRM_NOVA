import {
  UsuarioAccionSobreSiMismoError,
  UsuarioNoEncontradoError,
  UsuarioSesionDeSuperAdminError,
  UsuarioSesionNoEncontradaError,
} from '../../domain/errors/usuario.errors';
import { RolUsuario } from '../../domain/enums/rol-usuario.enum';
import { UsuarioQueryPort } from '../../domain/ports/usuario-query.port';
import { SesionesUsuarioFake } from '../../test/fakes/sesiones-usuario.fake';
import { SesionAbierta } from '../ports/sesiones-usuario.port';
import { CerrarSesionUsuarioUseCase } from './cerrar-sesion-usuario.use-case';
import { CerrarSesionesUsuarioUseCase } from './cerrar-sesiones-usuario.use-case';
import { ListarSesionesUsuarioUseCase } from './listar-sesiones-usuario.use-case';

const sesion = (id: string): SesionAbierta => ({
  id,
  plataforma: 'WEB',
  ip: null,
  userAgent: null,
  creadaEn: new Date('2026-12-01T12:00:00Z'),
  ultimaActividadEn: new Date('2026-12-01T12:00:00Z'),
  expiraInactividadEn: new Date('2026-12-04T12:00:00Z'),
  actual: false,
});

/** El 7 es de oficina y el 8, super administrador. */
const ROLES = new Map([
  [7, RolUsuario.OFICINA],
  [8, RolUsuario.SUPER_ADMIN],
]);
const consultas = {
  findDetail: (id: number) =>
    Promise.resolve(ROLES.has(id) ? { rol: ROLES.get(id) } : null),
} as unknown as UsuarioQueryPort;

describe('Sesiones de otro usuario', () => {
  let sesiones: SesionesUsuarioFake;

  beforeEach(() => {
    sesiones = new SesionesUsuarioFake();
    sesiones.abiertas.set(7, [sesion('a'), sesion('b')]);
  });

  it('las lista y marca la de quien consulta', async () => {
    const lista = await new ListarSesionesUsuarioUseCase(
      consultas,
      sesiones,
    ).execute({ usuarioId: 7, sesionActualId: 'b' });

    expect(lista.map((s) => [s.id, s.actual])).toEqual([
      ['a', false],
      ['b', true],
    ]);
  });

  it('cierra una solo si es de ese usuario', async () => {
    const cerrar = new CerrarSesionUsuarioUseCase(consultas, sesiones);
    const quien = { actorId: 1, actorEsSuperAdmin: false, usuarioId: 7 };

    await cerrar.execute({ ...quien, sesionId: 'a' });
    await expect(
      cerrar.execute({ ...quien, sesionId: 'de-otro' }),
    ).rejects.toBeInstanceOf(UsuarioSesionNoEncontradaError);

    expect(sesiones.cierresPorAdministrador).toEqual([
      { usuarioId: 7, sesionId: 'a' },
    ]);
  });

  it('cierra todas y dice cuántas', async () => {
    const result = await new CerrarSesionesUsuarioUseCase(
      consultas,
      sesiones,
    ).execute({ actorId: 1, actorEsSuperAdmin: false, usuarioId: 7 });

    expect(result).toEqual({ revocadas: 2 });
  });

  it('no deja actuar sobre la propia cuenta', async () => {
    await expect(
      new CerrarSesionUsuarioUseCase(consultas, sesiones).execute({
        actorId: 7,
        actorEsSuperAdmin: false,
        usuarioId: 7,
        sesionId: 'a',
      }),
    ).rejects.toBeInstanceOf(UsuarioAccionSobreSiMismoError);
    await expect(
      new CerrarSesionesUsuarioUseCase(consultas, sesiones).execute({
        actorId: 7,
        actorEsSuperAdmin: false,
        usuarioId: 7,
      }),
    ).rejects.toBeInstanceOf(UsuarioAccionSobreSiMismoError);
    expect(sesiones.cierresPorAdministrador).toEqual([]);
  });

  it('las de un super administrador solo las cierra otro', async () => {
    sesiones.abiertas.set(8, [sesion('c')]);
    const una = new CerrarSesionUsuarioUseCase(consultas, sesiones);
    const todas = new CerrarSesionesUsuarioUseCase(consultas, sesiones);
    const administrador = {
      actorId: 1,
      actorEsSuperAdmin: false,
      usuarioId: 8,
    };

    await expect(
      una.execute({ ...administrador, sesionId: 'c' }),
    ).rejects.toBeInstanceOf(UsuarioSesionDeSuperAdminError);
    await expect(todas.execute(administrador)).rejects.toBeInstanceOf(
      UsuarioSesionDeSuperAdminError,
    );
    expect(sesiones.cierresPorAdministrador).toEqual([]);

    await expect(
      todas.execute({ ...administrador, actorEsSuperAdmin: true }),
    ).resolves.toEqual({ revocadas: 1 });
  });

  it('responde que no existe un usuario desconocido', async () => {
    await expect(
      new CerrarSesionesUsuarioUseCase(consultas, sesiones).execute({
        actorId: 1,
        actorEsSuperAdmin: false,
        usuarioId: 99,
      }),
    ).rejects.toBeInstanceOf(UsuarioNoEncontradoError);
  });
});
