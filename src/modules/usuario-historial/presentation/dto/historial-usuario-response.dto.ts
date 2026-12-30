import { Participacion } from '../../domain/enums/participacion.enum';

export class ClienteHistorialResponseDto {
  id: number;
  nombre: string;
}

export class RegistroHistorialResponseDto {
  id: number;
  /** Lo que se abre al pulsar la fila (en un pago, su factura) */
  destinoId: number;
  fecha: string;
  fechaFin: string | null;
  referencia: string;
  detalle: string | null;
  cliente: ClienteHistorialResponseDto | null;
  /** Fase del ticket, método del pago o estado del registro */
  estado: string | null;
  monto: number | null;
  participacion: Participacion[];
}

export class PagosHistorialResponseDto {
  cantidad: number;
  monto: number;
}

export class ResumenHistorialResponseDto {
  ticketsResueltos: number;
  /** Sin resolver ni cancelar, hoy */
  ticketsPendientes: number;
  ticketsCreados: number;
  pagos: PagosHistorialResponseDto;
  facturasCreadas: number;
  instalaciones: number;
  desinstalaciones: number;
  /** Rutas asignadas hoy */
  rutas: number;
}
