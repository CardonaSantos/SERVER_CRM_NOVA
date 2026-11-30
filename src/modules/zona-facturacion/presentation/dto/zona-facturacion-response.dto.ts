import { ModoCorteZona } from '../../domain/enums/modo-corte-zona.enum';

export class ZonaFacturacionCorteResponseDto {
  /** Hasta dónde llega la cobranza automática */
  modo: ModoCorteZona;
  /** Facturas vencidas para entrar en mora */
  facturasVencidas: number | null;
  /** Días entre el aviso de mora y el corte */
  diasGracia: number | null;
  /** Intentos de corte por cliente */
  maxReintentos: number;
  /** Último cambio de esta configuración (ISO 8601) */
  configuradoEn: string | null;
  /** Usuario que hizo el último cambio */
  configuradoPorId: number | null;
  /** Desde cuándo está en el modo actual (ISO 8601); de SOLO_LISTA se sube después de un mes */
  modoDesde: string | null;
}

export class ZonaFacturacionResponseDto {
  /** Id de la zona */
  id: number;
  /** Nombre visible */
  nombre: string;
  /** Día de generación de facturas */
  diaGeneracionFactura: number;
  /** Día de pago */
  diaPago: number;
  /** Día del primer recordatorio */
  diaRecordatorio: number | null;
  /** Día del segundo recordatorio */
  diaSegundoRecordatorio: number | null;
  /** Interruptor general de avisos */
  enviarRecordatorio: boolean;
  /** Aviso al generar la factura */
  enviarRecordatorioGeneracion: boolean;
  /** Aviso el día de pago */
  enviarAvisoPago: boolean;
  /** Primer recordatorio */
  enviarRecordatorio1: boolean;
  /** Segundo recordatorio */
  enviarRecordatorio2: boolean;
  /** Fecha de creación (ISO 8601) */
  creadoEn: string;
  /** Última actualización (ISO 8601) */
  actualizadoEn: string;
  /** Cobranza de la zona */
  corte: ZonaFacturacionCorteResponseDto;
}

export class ZonaFacturacionListadoResponseDto extends ZonaFacturacionResponseDto {
  /** Clientes no eliminados de la zona */
  clientesCount: number;
  /** Facturas de la zona */
  facturasCount: number;
}

export class ZonaFacturacionOpcionResponseDto {
  /** Id de la zona */
  id: number;
  /** Nombre visible */
  nombre: string;
  /** Clientes no eliminados de la zona */
  clientesCount: number;
  /** Facturas de la zona */
  facturasCount: number;
}

export class ZonaFacturacionEliminadaResponseDto {
  /** Id de la zona */
  zonaId: number;
  /** Momento del borrado lógico (ISO 8601) */
  eliminadoEn: string;
}
