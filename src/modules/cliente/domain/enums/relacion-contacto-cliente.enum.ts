/** Quién es el contacto para el cliente. */
export enum RelacionContactoCliente {
  /** Número propio del cliente. */
  TITULAR = 'TITULAR',
  /** Quien sabe dar razón del cliente; se copia en la ficha. */
  REFERENCIA = 'REFERENCIA',
  FAMILIAR = 'FAMILIAR',
  CONYUGE = 'CONYUGE',
  TRABAJO = 'TRABAJO',
  VECINO = 'VECINO',
  PAGADOR = 'PAGADOR',
  OTRO = 'OTRO',
}
