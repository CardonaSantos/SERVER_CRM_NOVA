import { RegistroHistorial } from '../../domain/read-models/historial.read-model';
import { Participacion } from '../../domain/enums/participacion.enum';

export const SELECT_CLIENTE = {
  select: { id: true, nombre: true, apellidos: true },
} as const;

export function clienteDe(
  cliente: { id: number; nombre: string; apellidos: string | null } | null,
): RegistroHistorial['cliente'] {
  if (!cliente) return null;

  return {
    id: cliente.id,
    nombre: [cliente.nombre, cliente.apellidos].filter(Boolean).join(' '),
  };
}

/** Las participaciones que cumple el usuario, en el orden dado. */
export function participaciones(
  casos: [Participacion, boolean][],
): Participacion[] {
  return casos.filter(([, cumple]) => cumple).map(([p]) => p);
}

/**
 * Filtro por el primer dato que exista: cuándo terminó, si no cuándo estaba
 * programado, si no cuándo se registró.
 */
export function enPeriodoDeCampo(rango: { gte?: Date; lt?: Date }) {
  if (!rango.gte && !rango.lt) return {};

  return {
    OR: [
      { fechaFinalizacion: rango },
      { fechaFinalizacion: null, fechaProgramada: rango },
      { fechaFinalizacion: null, fechaProgramada: null, creadoEn: rango },
    ],
  };
}
