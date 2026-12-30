import {
  MotivoCierreSesiones,
  SesionAbierta,
  SesionesUsuarioPort,
} from '../../application/ports/sesiones-usuario.port';

export class SesionesUsuarioFake implements SesionesUsuarioPort {
  readonly cierres: {
    usuarioId: number;
    excepto: string | null;
    motivo: MotivoCierreSesiones;
  }[] = [];

  /** Lo que devuelve `listarAbiertas`, por usuario. */
  abiertas = new Map<number, SesionAbierta[]>();
  readonly cierresPorAdministrador: {
    usuarioId: number;
    sesionId: string | null;
  }[] = [];

  listarAbiertas(
    usuarioId: number,
    sesionActualId: string,
  ): Promise<SesionAbierta[]> {
    return Promise.resolve(
      (this.abiertas.get(usuarioId) ?? []).map((s) => ({
        ...s,
        actual: s.id === sesionActualId,
      })),
    );
  }

  cerrarPorAdministrador(
    usuarioId: number,
    sesionId: string,
  ): Promise<boolean> {
    const suya = (this.abiertas.get(usuarioId) ?? []).some(
      (s) => s.id === sesionId,
    );
    if (suya) this.cierresPorAdministrador.push({ usuarioId, sesionId });
    return Promise.resolve(suya);
  }

  cerrarTodasPorAdministrador(usuarioId: number): Promise<number> {
    this.cierresPorAdministrador.push({ usuarioId, sesionId: null });
    return Promise.resolve(this.abiertas.get(usuarioId)?.length ?? 0);
  }

  cerrarTodas(
    usuarioId: number,
    motivo: MotivoCierreSesiones,
  ): Promise<number> {
    this.cierres.push({ usuarioId, excepto: null, motivo });
    return Promise.resolve(2);
  }

  cerrarOtras(
    usuarioId: number,
    sesionId: string,
    motivo: MotivoCierreSesiones,
  ): Promise<number> {
    this.cierres.push({ usuarioId, excepto: sesionId, motivo });
    return Promise.resolve(1);
  }
}
