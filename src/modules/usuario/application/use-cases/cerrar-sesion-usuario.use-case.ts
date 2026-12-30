import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  UsuarioNoEncontradoError,
  UsuarioSesionNoEncontradaError,
} from '../../domain/errors/usuario.errors';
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

export type CerrarSesionUsuarioInput = {
  actorId: number;
  actorEsSuperAdmin: boolean;
  usuarioId: number;
  sesionId: string;
};

/** Saca a ese equipo de la cuenta. No impide que vuelva a entrar. */
@Injectable()
export class CerrarSesionUsuarioUseCase {
  private readonly logger = new Logger(CerrarSesionUsuarioUseCase.name);

  constructor(
    @Inject(USUARIO_QUERY) private readonly consultas: UsuarioQueryPort,
    @Inject(SESIONES_USUARIO) private readonly sesiones: SesionesUsuarioPort,
  ) {}

  async execute(input: CerrarSesionUsuarioInput): Promise<void> {
    asegurarQueNoEsUnoMismo(input.actorId, input.usuarioId);

    const usuario = await this.consultas.findDetail(input.usuarioId);
    if (!usuario) throw new UsuarioNoEncontradoError();

    asegurarQuePuedeCerrarSesiones(input.actorEsSuperAdmin, usuario.rol);

    const cerrada = await this.sesiones.cerrarPorAdministrador(
      input.usuarioId,
      input.sesionId,
    );
    if (!cerrada) throw new UsuarioSesionNoEncontradaError();

    this.logger.log(
      `Usuario ${input.actorId} cerró una sesión del usuario ${input.usuarioId}.`,
    );
  }
}
