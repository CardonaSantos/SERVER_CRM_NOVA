import {
  claveTelefono,
  MotivoRevisionNumero,
  separarTelefonos,
} from 'src/common/hexagonal/telefonos';
import {
  NOMBRE_REFERENCIA,
  NOMBRE_TITULAR,
} from 'src/common/hexagonal/telefonos-cliente';
import { RelacionContactoCliente } from '../enums/relacion-contacto-cliente.enum';
import { DatosContactoCliente } from './contacto.policy';

export { claveTelefono, separarTelefonos, NOMBRE_REFERENCIA, NOMBRE_TITULAR };

/** Algo del texto original que conviene mirar a mano. */
export type MotivoRevision =
  | MotivoRevisionNumero
  /** La referencia tiene nombre pero no teléfono: se queda en la ficha. */
  | 'REFERENCIA_SIN_TELEFONO';

const DIGITOS_MINIMOS = 7;
const soloDigitos = (texto: string) => texto.replace(/\D/g, '');

/** Lo que la ficha guarda en sus columnas de teléfono y referencia. */
export type TelefonosFicha = {
  telefono: string | null;
  referenciaNombre: string | null;
  referenciaTelefono: string | null;
};

export type ContactoExistente = {
  id: number;
  telefono: string;
  relacion: RelacionContactoCliente;
  esPrincipal: boolean;
};

export type ContactoNuevo = DatosContactoCliente & { esPrincipal: boolean };

export type PlanPrincipal = {
  /** Contacto que ya tiene el número principal y pasa a serlo. */
  promover: number | null;
  crear: ContactoNuevo[];
  revisar: MotivoRevision[];
};

/**
 * Contactos que faltan para que el teléfono de la ficha quede como principal.
 * Los demás números del mismo campo también reciben mensajes, como hoy. Con
 * un principal ya marcado no hace nada.
 */
export function planificarPrincipal(
  telefono: string | null,
  existentes: ContactoExistente[],
): PlanPrincipal {
  if (existentes.some((c) => c.esPrincipal)) {
    return { promover: null, crear: [], revisar: [] };
  }

  const { numeros, revisar } = separarTelefonos(telefono);
  const porClave = new Map(
    existentes.map((c) => [claveTelefono(c.telefono), c.id]),
  );
  let promover: number | null = null;
  const crear: ContactoNuevo[] = [];

  numeros.forEach(({ telefono: numero, nota }, indice) => {
    const esPrincipal = indice === 0;
    const existente = porClave.get(claveTelefono(numero));
    if (existente !== undefined) {
      if (esPrincipal) promover = existente;
      return;
    }
    crear.push({
      nombre: NOMBRE_TITULAR,
      telefono: numero,
      relacion: RelacionContactoCliente.TITULAR,
      whatsapp: true,
      nota,
      esPrincipal,
    });
  });

  return { promover, crear, revisar };
}

/**
 * Contacto de referencia que falta. Nace sin recibir mensajes. Si ya hay uno,
 * o su número ya está anotado, no crea nada.
 */
export function planificarReferencia(
  ficha: TelefonosFicha,
  existentes: ContactoExistente[],
): { crear: ContactoNuevo | null; revisar: MotivoRevision[] } {
  const telefono = ficha.referenciaTelefono?.trim() ?? '';
  const nombre = ficha.referenciaNombre?.trim() ?? '';
  const nada = { crear: null, revisar: [] };

  if (soloDigitos(telefono).length < DIGITOS_MINIMOS) {
    return nombre || telefono
      ? { crear: null, revisar: ['REFERENCIA_SIN_TELEFONO'] }
      : nada;
  }

  const yaEsta = existentes.some(
    (c) =>
      c.relacion === RelacionContactoCliente.REFERENCIA ||
      claveTelefono(c.telefono) === claveTelefono(telefono),
  );
  if (yaEsta) return nada;

  return {
    crear: {
      nombre: nombre || NOMBRE_REFERENCIA,
      telefono,
      relacion: RelacionContactoCliente.REFERENCIA,
      whatsapp: false,
      nota: null,
      esPrincipal: false,
    },
    revisar: [],
  };
}
