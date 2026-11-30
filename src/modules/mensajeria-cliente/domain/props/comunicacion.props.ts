import {
  EstadoComunicacion,
  MotivoComunicacion,
  TipoComunicacion,
} from '../enums/comunicacion.enum';

export type ComunicacionProps = {
  id: number | null;
  claveIdempotencia: string;
  clienteId: number;
  tipo: TipoComunicacion;
  /** Plantilla de WhatsApp; null si no está configurada. */
  plantilla: string | null;
  /** Valores de las variables del cuerpo, en orden. */
  variables: string[];
  /** Números usados en el último intento. */
  destinos: string[];
  estado: EstadoComunicacion;
  motivoEstado: MotivoComunicacion | null;
  intentos: number;
  programadaPara: Date;
  primerIntentoEn: Date | null;
  enviadaEn: Date | null;
  proveedorMensajeIds: string[];
  /** Código del último error del proveedor. */
  errorCodigo: string | null;
  facturaInternetId: number | null;
  casoMoraId: number | null;
  renglonCorteId: number | null;
  creadoEn: Date;
  actualizadoEn: Date;
};

export type EncolarComunicacionProps = {
  /** `<TIPO>:<referencia>-<id>`: `AVISO_MORA:caso-120`. */
  claveIdempotencia: string;
  clienteId: number;
  tipo: TipoComunicacion;
  plantilla: string | null;
  variables: string[];
  /** Por defecto, ahora. */
  programadaPara?: Date | null;
  facturaInternetId?: number | null;
  casoMoraId?: number | null;
  renglonCorteId?: number | null;
};

/** Resultado de intentar el envío a cada número de la comunicación. */
export type IntentoEnvio = {
  destinos: string[];
  /** Ids que devolvió el proveedor por cada número aceptado. */
  mensajeIds: Array<string | null>;
};
