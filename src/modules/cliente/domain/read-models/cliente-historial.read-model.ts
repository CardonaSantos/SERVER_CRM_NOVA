import { DireccionOrden } from 'src/common/hexagonal/paginacion';
import { EstadoClientePersistido } from '../enums/estado-operativo-cliente.enum';
import { TipoCambioCliente } from '../enums/tipo-cambio-cliente.enum';

export type HistorialEstadoClienteFiltros = {
  tipos?: TipoCambioCliente[];
  /** Busca en el motivo y la descripción. */
  search?: string;
  /** Por fecha; por omisión, el más reciente primero. */
  sortDir?: DireccionOrden;
};

/** Un renglón del historial de estados del cliente. */
export type HistorialEstadoClienteItem = {
  id: number;
  tipoCambio: TipoCambioCliente;
  estadoAnterior: EstadoClientePersistido | null;
  estadoNuevo: EstadoClientePersistido | null;
  eliminadoAnterior: boolean | null;
  eliminadoNuevo: boolean | null;
  whatsappActivoAnterior: boolean | null;
  whatsappActivoNuevo: boolean | null;
  motivo: string | null;
  descripcion: string | null;
  cambiadoPor: { id: number; nombre: string } | null;
  creadoEn: Date;
};
