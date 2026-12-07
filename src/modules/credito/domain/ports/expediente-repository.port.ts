import {
  DatosExpediente,
  ExpedienteVista,
  NuevoArchivoExpediente,
  UbicacionArchivo,
} from '../read-models/expediente.read-model';

export const EXPEDIENTE_REPOSITORY = Symbol('EXPEDIENTE_REPOSITORY');

export interface ExpedienteRepositoryPort {
  clienteExiste(clienteId: number): Promise<boolean>;
  findByCliente(clienteId: number): Promise<ExpedienteVista | null>;

  /** Crea el expediente si no existe, o reemplaza sus datos y referencias. */
  guardarDatos(clienteId: number, datos: DatosExpediente): Promise<number>;
  /** Crea un expediente vacío si el cliente no tiene; devuelve su id. */
  asegurar(clienteId: number): Promise<number>;

  contarArchivos(expedienteId: number): Promise<number>;
  agregarArchivos(
    expedienteId: number,
    archivos: readonly NuevoArchivoExpediente[],
  ): Promise<void>;

  findArchivo(
    clienteId: number,
    archivoId: number,
  ): Promise<UbicacionArchivo | null>;
  /** Lo marca eliminado (no sale en las lecturas). */
  eliminarArchivo(archivoId: number): Promise<void>;

  /** Borra el expediente con sus referencias y archivos; devuelve dónde estaban los archivos. */
  eliminar(clienteId: number): Promise<UbicacionArchivo[] | null>;
}
