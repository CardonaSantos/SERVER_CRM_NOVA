import { DireccionOrden } from 'src/common/hexagonal/paginacion';
import { Participacion } from '../enums/participacion.enum';

export type FiltrosHistorial = {
  usuarioId: number;
  /** `YYYY-MM-DD`, días completos de Guatemala. */
  desde: string | null;
  hasta: string | null;
  participacion: Participacion | null;
  /** Solo tickets: los resueltos, fechados por su cierre. */
  resueltos: boolean;
  sortDir: DireccionOrden;
};

/** Una fila del historial, igual para todos los tipos. */
export type RegistroHistorial = {
  id: number;
  /** Lo que se abre al pulsar la fila (en un pago, su factura). */
  destinoId: number;
  fecha: Date;
  fechaFin: Date | null;
  referencia: string;
  detalle: string | null;
  cliente: { id: number; nombre: string } | null;
  /** Valor del enum propio de cada tipo. */
  estado: string | null;
  monto: number | null;
  participacion: Participacion[];
};

export type ResumenHistorial = {
  /** Como principal o apoyo, resueltos en el periodo. */
  ticketsResueltos: number;
  /** Sin resolver ni cancelar, hoy. */
  ticketsPendientes: number;
  ticketsCreados: number;
  pagos: { cantidad: number; monto: number };
  facturasCreadas: number;
  /** Como técnico, finalizadas en el periodo. */
  instalaciones: number;
  desinstalaciones: number;
  /** Rutas de cobro que tiene asignadas hoy. */
  rutas: number;
};
