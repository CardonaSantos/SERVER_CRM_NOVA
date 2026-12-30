import { Participacion } from '../enums/participacion.enum';
import { TipoHistorial } from '../enums/tipo-historial.enum';
import { HistorialFiltroInvalidoError } from '../errors/usuario-historial.errors';
import { FiltrosHistorial } from '../read-models/historial.read-model';

/** Por cuál participación se puede filtrar cada tipo. `TECNICO` incluye el apoyo. */
const PARTICIPACIONES: Record<TipoHistorial, Participacion[]> = {
  [TipoHistorial.TICKETS]: [Participacion.TECNICO, Participacion.CREADOR],
  [TipoHistorial.PAGOS]: [],
  [TipoHistorial.FACTURAS]: [],
  [TipoHistorial.RUTAS]: [],
  [TipoHistorial.INSTALACIONES]: [
    Participacion.TECNICO,
    Participacion.ASESOR,
    Participacion.CREADOR,
    Participacion.COMPLETADOR,
  ],
  [TipoHistorial.DESINSTALACIONES]: [
    Participacion.TECNICO,
    Participacion.SOLICITANTE,
    Participacion.EJECUTOR,
    Participacion.CREADOR,
  ],
};

export function asegurarRango(
  desde: string | null,
  hasta: string | null,
): void {
  if (desde && hasta && desde > hasta) {
    throw new HistorialFiltroInvalidoError(
      'La fecha inicial no puede ser posterior a la final.',
    );
  }
}

export function asegurarFiltros(
  tipo: TipoHistorial,
  filtros: FiltrosHistorial,
): void {
  asegurarRango(filtros.desde, filtros.hasta);

  if (
    filtros.participacion &&
    !PARTICIPACIONES[tipo].includes(filtros.participacion)
  ) {
    throw new HistorialFiltroInvalidoError(
      'Ese filtro de participación no aplica a estos registros.',
    );
  }

  if (filtros.resueltos && tipo !== TipoHistorial.TICKETS) {
    throw new HistorialFiltroInvalidoError(
      'El filtro de resueltos solo aplica a tickets.',
    );
  }
}
