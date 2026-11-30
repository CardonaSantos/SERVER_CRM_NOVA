import { DireccionOrden } from 'src/common/hexagonal/paginacion';
import { OrdenZonaFacturacion } from '../enums/orden-zona-facturacion.enum';
import { ModoCorteZona } from '../enums/modo-corte-zona.enum';
import {
  ConfiguracionCorteZona,
  ZonaFacturacionConfiguracion,
} from '../props/zona-facturacion.props';

export type ZonaFacturacionFiltros = {
  /** Busca en el nombre. */
  search?: string;
  sortBy?: OrdenZonaFacturacion;
  sortDir?: DireccionOrden;
};

export type ZonaFacturacionOpcion = {
  id: number;
  nombre: string;
  /** Clientes no eliminados. */
  clientes: number;
  facturas: number;
};

export type ZonaFacturacionListItem = ZonaFacturacionConfiguracion &
  ConfiguracionCorteZona &
  ZonaFacturacionOpcion & {
    creadoEn: Date;
    actualizadoEn: Date;
  };

/** Cobranza de una zona activa con el corte encendido (lo lee `cobranza`). */
export type ConfiguracionCorteZonaReadModel = {
  zonaId: number;
  modoCorte: ModoCorteZona;
  facturasVencidasCorte: number;
  diasGraciaCorte: number;
  maxReintentosCorte: number;
};

/**
 * Días e interruptores con los que la jornada factura y avisa a una zona
 * (`ciclo-facturacion`). Un día `null` es un aviso sin configurar.
 */
export type CicloFacturacionZonaReadModel = {
  zonaId: number;
  nombre: string;
  diaGeneracion: number;
  diaPago: number;
  diaRecordatorio1: number | null;
  diaRecordatorio2: number | null;
  /** Interruptor general de avisos de la zona. */
  enviarRecordatorio: boolean;
  enviarAvisoGeneracion: boolean;
  enviarRecordatorio1: boolean;
  enviarRecordatorio2: boolean;
  enviarAvisoPago: boolean;
};
