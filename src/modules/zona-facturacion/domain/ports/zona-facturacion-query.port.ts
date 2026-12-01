import { Paginacion, ResultadoPaginado } from 'src/common/hexagonal/paginacion';
import {
  CicloFacturacionZonaReadModel,
  ConfiguracionCorteZonaReadModel,
  ZonaFacturacionFiltros,
  ZonaFacturacionListItem,
  ZonaFacturacionOpcion,
} from '../read-models/zona-facturacion-listado.read-model';

export const ZONA_FACTURACION_QUERY = Symbol('ZONA_FACTURACION_QUERY');

/** Consultas de zonas activas (las eliminadas no aparecen). */
export interface ZonaFacturacionQueryPort {
  findMany(
    filtros: ZonaFacturacionFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<ZonaFacturacionListItem>>;

  /** Una zona activa con sus contadores; `null` si no existe o está eliminada. */
  findById(id: number): Promise<ZonaFacturacionListItem | null>;

  /** Todas las zonas activas, para combos y filtros. */
  findOpciones(): Promise<ZonaFacturacionOpcion[]>;

  /**
   * Zonas activas con modo de corte distinto de DESACTIVADO y con facturas
   * vencidas y gracia configuradas, por id.
   */
  findConfiguracionesCorte(): Promise<ConfiguracionCorteZonaReadModel[]>;

  /** Días e interruptores de facturación de todas las zonas activas, por id. */
  findCiclosFacturacion(): Promise<CicloFacturacionZonaReadModel[]>;
}
