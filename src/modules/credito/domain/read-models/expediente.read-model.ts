import { TipoArchivoExpediente } from '../enums/credito.enum';

export type ReferenciaVista = {
  id: number;
  nombre: string;
  telefono: string;
  relacion: string;
};

export type ArchivoExpedienteVista = {
  id: number;
  tipo: TipoArchivoExpediente;
  url: string;
  descripcion: string | null;
  mimeType: string;
  size: number;
  creadoEn: Date;
};

export type ExpedienteVista = {
  id: number;
  clienteId: number;
  fuenteIngresos: string | null;
  tieneDeudas: boolean | null;
  detalleDeudas: string | null;
  referencias: ReferenciaVista[];
  /** Solo los que no se eliminaron, el más reciente primero. */
  archivos: ArchivoExpedienteVista[];
  creadoEn: Date;
  actualizadoEn: Date;
};

export type DatosExpediente = {
  fuenteIngresos: string | null;
  tieneDeudas: boolean | null;
  detalleDeudas: string | null;
  referencias: { nombre: string; telefono: string; relacion: string }[];
};

/** Dónde quedó un archivo en el almacenamiento (no sale por la API). */
export type UbicacionArchivo = { bucket: string; key: string };

export type NuevoArchivoExpediente = UbicacionArchivo & {
  tipo: TipoArchivoExpediente;
  url: string;
  descripcion: string | null;
  mimeType: string;
  size: number;
};
