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

export type ComunicacionClienteFiltros = {
  tipos?: TipoComunicacion[];
  estados?: EstadoComunicacion[];
  /** Por fecha de registro, `YYYY-MM-DD`, días completos de Guatemala. */
  desde?: string;
  hasta?: string;
  /** Busca en el nombre de la plantilla. */
  search?: string;
  /** Por fecha de registro; por omisión, la más reciente primero. */
  sortDir?: 'asc' | 'desc';
};

/** La deuda que el mensaje le informó al cliente. */
export type DeudaInformada = {
  facturas: number;
  total: number;
  /** `null` si el mensaje no los lleva. */
  diasGracia: number | null;
};

/** Una comunicación en la ficha del cliente. Sin las variables crudas del mensaje. */
export type ComunicacionClienteItem = {
  id: number;
  tipo: TipoComunicacion;
  estado: EstadoComunicacion;
  motivo: MotivoComunicacion | null;
  plantilla: string | null;
  /** Números usados en el último intento. */
  destinos: string[];
  intentos: number;
  errorCodigo: string | null;
  programadaPara: Date;
  primerIntentoEn: Date | null;
  enviadaEn: Date | null;
  facturaInternetId: number | null;
  /** Solo en avisos de mora y de suspensión. */
  deuda: DeudaInformada | null;
  creadoEn: Date;
};
