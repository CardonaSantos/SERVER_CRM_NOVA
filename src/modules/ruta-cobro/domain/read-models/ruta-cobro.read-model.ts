import { ContactoTelefono } from 'src/common/hexagonal/telefonos-cliente';
import { DireccionOrden } from 'src/common/hexagonal/paginacion';
import { EstadoRutaCobro } from '../enums/estado-ruta-cobro.enum';
import { OrdenRutaCobro } from '../enums/orden-ruta-cobro.enum';
import { TotalesRutaCobro } from '../policies/totales-ruta.policy';

export type RutaCobroFiltros = {
  /** Busca en el nombre. */
  search?: string;
  estados?: EstadoRutaCobro[];
  cobradorId?: number;
  sortBy?: OrdenRutaCobro;
  sortDir?: DireccionOrden;
};

export type FiltrosContadoresRuta = Pick<
  RutaCobroFiltros,
  'search' | 'cobradorId'
>;

/** Cuántas rutas hay en cada vista: abiertas (se cobra) y cerradas (el resto). */
export type ContadoresRutaCobro = {
  abiertas: number;
  cerradas: number;
  todas: number;
};

export type CobradorRuta = {
  id: number;
  nombre: string;
  rol: string;
  avatarUrl: string | null;
};

export type FotoClienteRuta = {
  id: number;
  url: string;
  titulo: string | null;
  descripcion: string | null;
};

export type RutaCobroResumen = {
  id: number;
  nombre: string;
  estado: EstadoRutaCobro;
  observaciones: string | null;
  cobrador: CobradorRuta | null;
  creadoEn: Date;
  actualizadoEn: Date;
  totales: TotalesRutaCobro;
};

export type FacturaPorCobrar = {
  id: number;
  periodo: string;
  montoPago: number;
  saldoPendiente: number;
  estado: string;
  detalleFactura: string | null;
  creadoEn: Date;
  fechaPagoEsperada: Date | null;
};

export type ClienteDeRuta = {
  id: number;
  nombre: string;
  apellidos: string | null;
  telefono: string | null;
  direccion: string | null;
  contactoReferencia: { nombre: string | null; telefono: string | null };
  /** Todos los números para llamar, con el principal primero. */
  telefonos: ContactoTelefono[];
  estadoCliente: string;
  zonaFacturacion: { id: number; nombre: string } | null;
  sector: string | null;
  plan: string | null;
  fechaInstalacion: Date | null;
  observaciones: string | null;
  ubicacion: { latitud: number; longitud: number } | null;
  saldoPendiente: number;
  /** Último pago del cliente, se haya hecho o no en una ruta. */
  ultimoPago: Date | null;
  /** Lo pagado por el cliente en esta ruta; 0 si aún no se le cobra. */
  cobradoEnRuta: number;
  /** Fotografías de la casa y la instalación, sin firmas ni documentos. */
  imagenes: FotoClienteRuta[];
  facturas: FacturaPorCobrar[];
};

export type PagoDeRuta = {
  id: number;
  facturaId: number;
  periodo: string;
  cliente: { id: number; nombre: string; apellidos: string | null };
  montoPagado: number;
  metodoPago: string;
  numeroBoleta: string | null;
  fechaPago: Date;
  /** Quien registró el pago; puede no ser el cobrador de la ruta. */
  cobrador: { id: number; nombre: string } | null;
};

/** Días `YYYY-MM-DD` de Guatemala, ambos incluidos. */
export type FiltrosPagosRuta = { desde?: string; hasta?: string };

/** La ruta con sus clientes no eliminados, primero los que más deben. */
export type RutaCobroDetalle = RutaCobroResumen & {
  clientes: ClienteDeRuta[];
};
