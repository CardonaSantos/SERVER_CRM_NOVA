import { ClienteContactoDatosInvalidosError } from '../errors/cliente.errors';
import { RelacionContactoCliente } from '../enums/relacion-contacto-cliente.enum';

/** Cuántos contactos, además del principal, puede tener un cliente. */
export const MAX_CONTACTOS_CLIENTE = 10;

export type DatosContactoCliente = {
  nombre: string;
  telefono: string;
  relacion: RelacionContactoCliente;
  whatsapp: boolean;
  nota: string | null;
};

/** Solo los campos que se guardan, sin ids ni fechas. */
export function datosDeContacto({
  nombre,
  telefono,
  relacion,
  whatsapp,
  nota,
}: DatosContactoCliente): DatosContactoCliente {
  return { nombre, telefono, relacion, whatsapp, nota };
}

const NOMBRE_MAX = 120;
const TELEFONO_MIN = 7;
const TELEFONO_MAX = 20;
const NOTA_MAX = 200;
/** Dígitos con los separadores que se escriben a mano: +502 5555-1234, (502) 5555 1234. */
const TELEFONO_VALIDO = /^\+?[\d\s\-()]+$/;

/**
 * Normaliza un contacto (texto recortado, nota vacía = sin nota) y rechaza lo
 * que no sirve para llamar o escribir. Con `conservarTelefono` el número no se
 * revisa: los copiados de la ficha pueden tener formatos antiguos y deben poder
 * encenderse, apagarse o renombrarse.
 */
export function normalizarContacto(
  datos: DatosContactoCliente,
  opciones: { conservarTelefono?: boolean } = {},
): DatosContactoCliente {
  const nombre = datos.nombre.trim();
  if (nombre.length === 0 || nombre.length > NOMBRE_MAX) {
    throw new ClienteContactoDatosInvalidosError(
      `El nombre del contacto es obligatorio y admite hasta ${NOMBRE_MAX} caracteres.`,
    );
  }

  const telefono = datos.telefono.trim();
  const digitos = telefono.replace(/\D/g, '');
  if (
    !opciones.conservarTelefono &&
    (!TELEFONO_VALIDO.test(telefono) ||
      digitos.length < TELEFONO_MIN ||
      telefono.length > TELEFONO_MAX)
  ) {
    throw new ClienteContactoDatosInvalidosError(
      `El teléfono del contacto debe tener entre ${TELEFONO_MIN} y ${TELEFONO_MAX} caracteres, solo números, espacios, guiones, paréntesis o un + al inicio.`,
    );
  }

  const nota = datos.nota?.trim() || null;
  if (nota !== null && nota.length > NOTA_MAX) {
    throw new ClienteContactoDatosInvalidosError(
      `La nota del contacto admite hasta ${NOTA_MAX} caracteres.`,
    );
  }

  return { ...datos, nombre, telefono, nota };
}
