import { Inject, Injectable, Logger } from '@nestjs/common';
import { UsuarioNoEncontradoError } from '../../domain/errors/usuario.errors';
import {
  asegurarQueNoEsUnoMismo,
  asegurarQuePuedeCerrarSesiones,
} from '../../domain/policies/super-admin.policy';
import {
  USUARIO_QUERY,
  UsuarioQueryPort,
} from '../../domain/ports/usuario-query.port';
import {
  SESIONES_USUARIO,
  SesionesUsuarioPort,
} from '../ports/sesiones-usuario.port';

export type CerrarSesionesUsuarioInput = {
  actorId: number;
  actorEsSuperAdmin: boolean;
  usuarioId: number;
};

/** Saca a la persona de todos sus equipos. No impide que vuelva a entrar. */
@Injectable()
export class CerrarSesionesUsuarioUseCase {
  private readonly logger = new Logger(CerrarSesionesUsuarioUseCase.name);

  constructor(
    @Inject(USUARIO_QUERY) private readonly consultas: UsuarioQueryPort,
    @Inject(SESIONES_USUARIO) private readonly sesiones: SesionesUsuarioPort,
  ) {}

  async execute(
    input: CerrarSesionesUsuarioInput,
  ): Promise<{ revocadas: number }> {
    asegurarQueNoEsUnoMismo(input.actorId, input.usuarioId);

    const usuario = await this.consultas.findDetail(input.usuarioId);
    if (!usuario) throw new UsuarioNoEncontradoError();

    asegurarQuePuedeCerrarSesiones(input.actorEsSuperAdmin, usuario.rol);

    const revocadas = await this.sesiones.cerrarTodasPorAdministrador(
      input.usuarioId,
    );

    this.logger.log(
      `Usuario ${input.actorId} cerró ${revocadas} sesión(es) del usuario ${input.usuarioId}.`,
    );

    return { revocadas };
  }
}
