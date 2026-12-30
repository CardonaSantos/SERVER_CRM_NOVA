/**
 * De dónde salen los teléfonos de un cliente. Mandan sus contactos; las
 * columnas de la ficha solo completan a quien todavía no tiene principal
 * (datos sin pasar a contactos).
 */
import { claveTelefono, separarTelefonos } from './telefonos';

/** Cómo se llama el contacto que guarda el número propio del cliente. */
export const NOMBRE_TITULAR = 'Titular';
/** Referencia anotada sin nombre. */
export const NOMBRE_REFERENCIA = 'Referencia';

export type ContactoTelefono = {
  nombre: string;
  telefono: string;
  relacion: string;
  esPrincipal: boolean;
  /** Recibe mensajes. */
  whatsapp: boolean;
};

export type FichaTelefonos = {
  telefono: string | null;
  contactoReferenciaNombre?: string | null;
  contactoReferenciaTelefono?: string | null;
};

/** El número principal; el de la ficha mientras no haya uno marcado. */
export function telefonoPrincipal(
  telefonoFicha: string | null,
  contactos: ReadonlyArray<{ telefono: string; esPrincipal: boolean }>,
): string | null {
  const principal = contactos.find((c) => c.esPrincipal);
  if (principal) return principal.telefono;

  const [primero] = separarTelefonos(telefonoFicha).numeros;
  return primero?.telefono ?? (telefonoFicha?.trim() || null);
}

/** Todos los números para llamar, con el principal primero. */
export function telefonosDelCliente(
  ficha: FichaTelefonos,
  contactos: ReadonlyArray<ContactoTelefono>,
): ContactoTelefono[] {
  const lista = contactos.map((c) => ({
    nombre: c.nombre,
    telefono: c.telefono,
    relacion: c.relacion,
    esPrincipal: c.esPrincipal,
    whatsapp: c.whatsapp,
  }));
  if (!lista.some((c) => c.esPrincipal)) completarConFicha(lista, ficha);

  return lista.sort((a, b) => Number(b.esPrincipal) - Number(a.esPrincipal));
}

function completarConFicha(
  lista: ContactoTelefono[],
  ficha: FichaTelefonos,
): void {
  const buscar = (telefono: string) =>
    lista.find((c) => claveTelefono(c.telefono) === claveTelefono(telefono));

  separarTelefonos(ficha.telefono).numeros.forEach(({ telefono }, indice) => {
    const anotado = buscar(telefono);
    if (anotado) {
      if (indice === 0) anotado.esPrincipal = true;
      return;
    }
    lista.push({
      nombre: NOMBRE_TITULAR,
      telefono,
      relacion: 'TITULAR',
      esPrincipal: indice === 0,
      whatsapp: true,
    });
  });

  const [referencia] = separarTelefonos(
    ficha.contactoReferenciaTelefono,
  ).numeros;
  if (
    referencia &&
    !buscar(referencia.telefono) &&
    !lista.some((c) => c.relacion === 'REFERENCIA')
  ) {
    lista.push({
      nombre: ficha.contactoReferenciaNombre?.trim() || NOMBRE_REFERENCIA,
      telefono: referencia.telefono,
      relacion: 'REFERENCIA',
      esPrincipal: false,
      whatsapp: false,
    });
  }
}

/**
 * Números de un cliente que reciben mensajes, separados por coma: los
 * contactos encendidos. Mientras no tenga principal marcado se suma el de la
 * ficha.
 */
export function telefonosQueReciben(
  telefonoFicha: string | null,
  contactos: ReadonlyArray<{
    telefono: string;
    whatsapp: boolean;
    esPrincipal: boolean;
  }>,
): string | null {
  const tienePrincipal = contactos.some((c) => c.esPrincipal);
  const numeros = [
    tienePrincipal ? null : telefonoFicha,
    ...contactos.filter((c) => c.whatsapp).map((c) => c.telefono),
  ].filter((numero): numero is string => Boolean(numero));

  return numeros.length > 0 ? numeros.join(',') : null;
}
