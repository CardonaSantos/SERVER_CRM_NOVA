import { Inject, Injectable } from '@nestjs/common';
import { UsuarioNoEncontradoError } from '../../domain/errors/usuario.errors';
import {
  USUARIO_QUERY,
  UsuarioQueryPort,
} from '../../domain/ports/usuario-query.port';
import {
  SesionAbierta,
  SESIONES_USUARIO,
  SesionesUsuarioPort,
} from '../ports/sesiones-usuario.port';

export type ListarSesionesUsuarioInput = {
  usuarioId: number;
  /** Sesión de quien consulta, para marcarla. */
  sesionActualId: string;
};

/** Dónde está abierta la cuenta de alguien. */
@Injectable()
export class ListarSesionesUsuarioUseCase {
  constructor(
    @Inject(USUARIO_QUERY) private readonly consultas: UsuarioQueryPort,
    @Inject(SESIONES_USUARIO) private readonly sesiones: SesionesUsuarioPort,
  ) {}

  async execute(input: ListarSesionesUsuarioInput): Promise<SesionAbierta[]> {
    if (!(await this.consultas.findDetail(input.usuarioId))) {
      throw new UsuarioNoEncontradoError();
    }

    return this.sesiones.listarAbiertas(input.usuarioId, input.sesionActualId);
  }
}
