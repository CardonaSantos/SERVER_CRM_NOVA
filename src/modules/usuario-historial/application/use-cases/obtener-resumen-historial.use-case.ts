import { Inject, Injectable } from '@nestjs/common';
import { HistorialUsuarioNoEncontradoError } from '../../domain/errors/usuario-historial.errors';
import { asegurarRango } from '../../domain/policies/filtros-historial.policy';
import {
  HISTORIAL_QUERY,
  HistorialQueryPort,
  PeriodoResumen,
} from '../../domain/ports/historial-query.port';
import { ResumenHistorial } from '../../domain/read-models/historial.read-model';

/** Los totales de una persona en un periodo. */
@Injectable()
export class ObtenerResumenHistorialUseCase {
  constructor(
    @Inject(HISTORIAL_QUERY) private readonly consultas: HistorialQueryPort,
  ) {}

  async execute(periodo: PeriodoResumen): Promise<ResumenHistorial> {
    asegurarRango(periodo.desde, periodo.hasta);

    if (!(await this.consultas.existeUsuario(periodo.usuarioId))) {
      throw new HistorialUsuarioNoEncontradoError();
    }

    return this.consultas.resumen(periodo);
  }
}
