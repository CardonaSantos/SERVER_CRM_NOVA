import {
  CicloFacturacionZonaReadModel,
  ConfiguracionCorteZonaReadModel,
} from './zona-facturacion.types';

export const ZONA_FACTURACION = Symbol('ZONA_FACTURACION');

export interface ZonaFacturacionFacadePort {
  /**
   * Confirma que se pueden asignar clientes a la zona. Llámala dentro de la
   * unidad de trabajo que asigna: la zona no podrá eliminarse hasta que termine.
   * @throws ZonaFacturacionNoEncontradaError si no existe.
   * @throws ZonaFacturacionEliminadaError si está eliminada.
   */
  verificarAsignable(zonaId: number): Promise<void>;

  /**
   * Zonas activas con el corte encendido (modo distinto de DESACTIVADO) y su
   * configuración: facturas vencidas, días de gracia y reintentos.
   */
  listarConfiguracionesCorte(): Promise<ConfiguracionCorteZonaReadModel[]>;

  /** Días de generación, pago y avisos, e interruptores, de las zonas activas. */
  listarCiclosFacturacion(): Promise<CicloFacturacionZonaReadModel[]>;
}
