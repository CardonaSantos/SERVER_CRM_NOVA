import {
  EstadoComunicacion,
  MotivoComunicacion,
  TipoComunicacion,
} from '../enums/comunicacion.enum';

/** En qué quedó una comunicación (lo consulta quien la encoló). */
export type EstadoComunicacionReadModel = {
  id: number;
  clienteId: number;
  tipo: TipoComunicacion;
  estado: EstadoComunicacion;
  motivo: MotivoComunicacion | null;
  intentos: number;
  programadaPara: Date;
  /** Cuando la cola la tomó por primera vez (la gracia del aviso de mora corre desde aquí). */
  primerIntentoEn: Date | null;
  enviadaEn: Date | null;
};
