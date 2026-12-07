import { EstadoCredito, TipoPlantillaLegal } from '../enums/credito.enum';

export type PlantillaLegalVista = {
  id: number;
  tipo: TipoPlantillaLegal;
  nombre: string;
  contenido: string;
  version: string;
  activa: boolean;
  creadoEn: Date;
  actualizadoEn: Date;
};

/** La fila de la lista no lleva el texto completo. */
export type PlantillaLegalListItem = Omit<PlantillaLegalVista, 'contenido'>;

export type PlantillaLegalFiltros = {
  tipo?: TipoPlantillaLegal;
  activa?: boolean;
  search?: string;
};

export type NuevaPlantillaLegal = {
  tipo: TipoPlantillaLegal;
  nombre: string;
  contenido: string;
  version: string;
};

export type CambiosPlantillaLegal = Partial<
  Pick<NuevaPlantillaLegal, 'nombre' | 'contenido' | 'version'>
>;

export type ContratoVista = {
  id: number;
  creditoId: number;
  contenido: string;
  version: string;
  firmadoEn: Date | null;
  creadoEn: Date;
  actualizadoEn: Date;
};

/** Lo que alimenta las variables de un documento. Las fechas ya vienen como texto de Guatemala. */
export type DatosDocumento = {
  cliente: {
    id: number;
    nombre: string;
    apellidos: string | null;
    dpi: string | null;
    telefono: string | null;
    direccion: string | null;
    municipio: string | null;
    departamento: string | null;
  };
  credito: {
    id: number;
    estado: EstadoCredito;
    montoCapital: number;
    montoTotal: number;
    montoCuota: number;
    engancheMonto: number;
    plazoCuotas: number;
    frecuencia: string;
    interesPorcentaje: number;
    interesMoraPorcentaje: number;
    intervaloDias: number;
    interesTipo: string;
    origenCredito: string;
    observaciones: string | null;
    fechaInicio: string;
    creadoEn: string;
  };
  cuotas: {
    numeroCuota: number;
    vence: string;
    montoTotal: number;
    estado: string;
    moras: { diasMora: number; interes: number }[];
  }[];
  pagos: { monto: number; fecha: string }[];
  empresa: {
    nombre: string;
    nit: string | null;
    direccion: string | null;
    telefono: string | null;
  };
};

export type DocumentoGenerado = {
  plantilla: Pick<PlantillaLegalVista, 'id' | 'tipo' | 'nombre' | 'version'>;
  creditoId: number;
  texto: string;
  /** Variables de la plantilla que no existen: quedan escritas tal cual. */
  sinResolver: string[];
};
