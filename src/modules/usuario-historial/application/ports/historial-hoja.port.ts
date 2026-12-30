import { TipoHistorial } from '../../domain/enums/tipo-historial.enum';
import { RegistroHistorial } from '../../domain/read-models/historial.read-model';

export const HISTORIAL_HOJA = Symbol('HISTORIAL_HOJA');

export interface HistorialHojaPort {
  generar(tipo: TipoHistorial, registros: RegistroHistorial[]): Promise<Buffer>;
}
