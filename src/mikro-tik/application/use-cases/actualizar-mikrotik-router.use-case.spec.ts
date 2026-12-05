import { MikrotikRouterEntity } from '../../domain/entities/mikrotik-router-entity';
import { ActualizarMikrotikRouterUseCase } from './actualizar-mikrotik-router.use-case';

function preparar() {
  const router = MikrotikRouterEntity.hydrate({
    id: 1,
    empresaId: 1,
    nombre: 'Router',
    host: '10.0.0.1',
    sshPort: 22,
    usuario: 'nova',
    descripcion: null,
    activo: true,
    oltId: null,
    passwordEnc: 'cifrada',
    creadoEn: new Date('2026-01-01T00:00:00Z'),
    actualizadoEn: new Date('2026-01-01T00:00:00Z'),
  });
  const repositorio = {
    findById: () => Promise.resolve(router),
    findByName: () => Promise.resolve(null),
    update: (entidad: MikrotikRouterEntity) => Promise.resolve(entidad),
  };
  const confirmadas: string[] = [];
  const casoDeUso = new ActualizarMikrotikRouterUseCase(
    repositorio as never,
    { encrypt: () => Promise.resolve('nueva-cifrada') } as never,
    {
      confirmar: (_usuarioId, contrasena) => {
        confirmadas.push(contrasena);
        return contrasena === 'buena'
          ? Promise.resolve()
          : Promise.reject(new Error('identidad'));
      },
    },
  );
  return { casoDeUso, confirmadas, router };
}

describe('ActualizarMikrotikRouterUseCase', () => {
  it('no pide contraseña si la conexión queda igual', async () => {
    const { casoDeUso, confirmadas } = preparar();

    await casoDeUso.execute({
      id: 1,
      usuarioId: 9,
      nombre: 'Otro nombre',
      host: ' 10.0.0.1 ',
      sshPort: 22,
    });

    expect(confirmadas).toEqual([]);
  });

  it('sin confirmar la identidad no cambia el host', async () => {
    const { casoDeUso, router } = preparar();

    await expect(
      casoDeUso.execute({ id: 1, usuarioId: 9, host: '10.9.9.9' }),
    ).rejects.toThrow('identidad');
    expect(router.host).toBe('10.0.0.1');
  });

  it('con la contraseña correcta sustituye la credencial', async () => {
    const { casoDeUso, router } = preparar();

    await casoDeUso.execute({
      id: 1,
      usuarioId: 9,
      password: 'del-router',
      contrasenaActual: 'buena',
    });

    expect(router.passwordEnc).toBe('nueva-cifrada');
  });
});
