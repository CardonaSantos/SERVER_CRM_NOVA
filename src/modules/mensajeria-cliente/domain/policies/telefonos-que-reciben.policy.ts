export type ContactoMensajeria = {
  telefono: string;
  whatsapp: boolean;
  esPrincipal: boolean;
};

/**
 * Teléfonos de un cliente que reciben mensajes, separados por coma: los
 * contactos encendidos. Mientras no tenga principal marcado (todavía sin pasar
 * a contactos) se suma el de la ficha.
 */
export function telefonosQueReciben(
  telefonoFicha: string | null,
  contactos: ContactoMensajeria[],
): string | null {
  const tienePrincipal = contactos.some((c) => c.esPrincipal);
  const numeros = [
    tienePrincipal ? null : telefonoFicha,
    ...contactos.filter((c) => c.whatsapp).map((c) => c.telefono),
  ].filter((numero): numero is string => Boolean(numero));

  return numeros.length > 0 ? numeros.join(',') : null;
}
