import { TelefonoClienteResponseDto } from 'src/common/http/telefono-cliente-response.dto';
import { EstadoRutaCobro } from '../../domain/enums/estado-ruta-cobro.enum';

export class CobradorRutaResponseDto {
  /** Id del usuario */
  id: number;
  /** Nombre */
  nombre: string;
  /** Rol del usuario */
  rol: string;
  /** Foto de perfil */
  avatarUrl: string | null;
}

export class TotalesRutaCobroResponseDto {
  /** Clientes no eliminados de la ruta */
  clientes: number;
  /** Clientes con algún pago registrado en la ruta */
  clientesCobrados: number;
  /** Facturas con deuda de esos clientes */
  facturasPendientes: number;
  /** Saldo de esas facturas */
  porCobrar: number;
  /** Pagos registrados en la ruta desde que se creó */
  cobrado: number;
}

/** Respuesta de crear, editar y cerrar. */
export class RutaCobroResponseDto {
  /** Id de la ruta */
  id: number;
  /** Nombre de la ruta */
  nombre: string;
  /** Estado */
  estado: EstadoRutaCobro;
  /** Id del cobrador asignado */
  cobradorId: number | null;
  /** Notas */
  observaciones: string | null;
  /** Creación (ISO 8601) */
  creadoEn: string;
  /** Último cambio (ISO 8601) */
  actualizadoEn: string;
}

export class RutaCobroResumenResponseDto {
  /** Id de la ruta */
  id: number;
  /** Nombre de la ruta */
  nombre: string;
  /** Estado */
  estado: EstadoRutaCobro;
  /** Notas */
  observaciones: string | null;
  /** Cobrador asignado */
  cobrador: CobradorRutaResponseDto | null;
  /** Creación (ISO 8601) */
  creadoEn: string;
  /** Último cambio (ISO 8601) */
  actualizadoEn: string;
  /** Totales calculados al consultar */
  totales: TotalesRutaCobroResponseDto;
}

export class ClienteDeRutaResponseDto {
  /** Id del cliente */
  id: number;
  /** Nombre y apellidos */
  nombreCompleto: string;
  /** Teléfono principal */
  telefono: string | null;
  /** Todos los números para llamar */
  telefonos: TelefonoClienteResponseDto[];
  /** Dirección */
  direccion: string | null;
  /** Estado del servicio */
  estadoCliente: string;
  /** Zona de facturación */
  zonaFacturacion: { id: number; nombre: string } | null;
  /** Coordenadas */
  ubicacion: { latitud: number; longitud: number } | null;
  /** Lo que debe */
  saldoPendiente: number;
  /** Cuántas facturas debe */
  facturasPendientes: number;
  /** Lo que pagó en esta ruta */
  cobradoEnRuta: number;
}

export class FotoClienteRutaResponseDto {
  /** Id del archivo */
  id: number;
  /** Dirección de la imagen */
  url: string;
  /** Título */
  titulo: string | null;
  /** Descripción */
  descripcion: string | null;
}

/** Pantalla de administración y edición de una ruta. */
export class RutaCobroDetalleResponseDto extends RutaCobroResumenResponseDto {
  /** Primero los que más deben */
  clientes: ClienteDeRutaResponseDto[];
}

export class FacturaPorCobrarResponseDto {
  /** Id de la factura */
  id: number;
  /** Mes facturado, `YYYYMM` */
  periodo: string;
  /** Monto de la factura */
  montoPago: number;
  /** Lo que falta pagar */
  saldoPendiente: number;
  /** PENDIENTE, PARCIAL o VENCIDA */
  estadoFacturaInternet: string;
  /** Detalle */
  detalleFactura: string | null;
  /** Creación (ISO 8601) */
  creadoEn: string;
  /** Vencimiento (ISO 8601) */
  fechaPagoEsperada: string | null;
}

export class ClienteEnCobroResponseDto {
  /** Id del cliente */
  id: number;
  /** Nombre y apellidos */
  nombreCompleto: string;
  /** Teléfono */
  telefono: string | null;
  /** Dirección */
  direccion: string | null;
  /** Persona de referencia */
  contactoReferencia: { nombre: string | null; telefono: string | null };
  telefonos: TelefonoClienteResponseDto[];
  /** Coordenadas */
  ubicacion: { latitud: number; longitud: number } | null;
  /** Lo que debe */
  saldoPendiente: number;
  /** Último pago (ISO 8601) */
  ultimoPago: string | null;
  /** Lo que pagó en esta ruta */
  cobradoEnRuta: number;
  /** Hasta 12 fotografías, sin firmas ni documentos */
  imagenes: FotoClienteRutaResponseDto[];
  /** Facturas con deuda, la más antigua primero */
  facturas: FacturaPorCobrarResponseDto[];
}

/** Pantalla de cobro en calle. */
export class RutaEnCobroResponseDto extends RutaCobroResumenResponseDto {
  /** Primero los que más deben */
  clientes: ClienteEnCobroResponseDto[];
}

export class RutasAsignadasResponseDto {
  /** Rutas abiertas del usuario */
  rutas: RutaCobroResumenResponseDto[];
  /** Suma de las rutas listadas */
  totales: { rutas: number; clientes: number };
}

export class PagoDeRutaResponseDto {
  /** Id del pago */
  id: number;
  /** Factura pagada */
  facturaId: number;
  /** Mes facturado, `YYYYMM` */
  periodo: string;
  /** Cliente */
  cliente: { id: number; nombreCompleto: string };
  /** Monto */
  montoPagado: number;
  /** Método de pago */
  metodoPago: string;
  /** Boleta o transferencia */
  numeroBoleta: string | null;
  /** Momento del pago (ISO 8601) */
  fechaPago: string;
  /** Quien registró el pago */
  cobrador: { id: number; nombre: string } | null;
}

export class PagosDeRutaResponseDto {
  /** El más reciente primero */
  pagos: PagoDeRutaResponseDto[];
  /** Totales de los pagos listados */
  resumen: {
    cantidad: number;
    total: number;
    porMetodo: { metodoPago: string; cantidad: number; total: number }[];
  };
}

export class RutaCobroEliminadaResponseDto {
  /** Ruta eliminada */
  rutaId: number;
  /** Momento de la eliminación (ISO 8601) */
  eliminadoEn: string;
}
