/** Para leer la relación `contactos` de `ClienteInternet` junto a sus datos. */
export const CONTACTOS_TELEFONO = {
  select: {
    nombre: true,
    telefono: true,
    relacion: true,
    esPrincipal: true,
    whatsapp: true,
  },
  orderBy: [{ esPrincipal: 'desc' as const }, { id: 'asc' as const }],
};
