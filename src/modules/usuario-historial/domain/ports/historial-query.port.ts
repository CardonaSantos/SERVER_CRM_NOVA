import { Paginacion, ResultadoPaginado } from 'src/common/hexagonal/paginacion';
import { TipoHistorial } from '../enums/tipo-historial.enum';
import {
  FiltrosHistorial,
  RegistroHistorial,
  ResumenHistorial,
} from '../read-models/historial.read-model';

export const HISTORIAL_QUERY = Symbol('HISTORIAL_QUERY');

export type PeriodoResumen = {
  usuarioId: number;
  desde: string | null;
  hasta: string | null;
};

export interface HistorialQueryPort {
  existeUsuario(usuarioId: number): Promise<boolean>;

  findMany(
    tipo: TipoHistorial,
    filtros: FiltrosHistorial,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<RegistroHistorial>>;

  resumen(periodo: PeriodoResumen): Promise<ResumenHistorial>;
}
