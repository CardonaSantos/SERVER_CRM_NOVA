export const MENSAJERIA_CONFIG = Symbol('MENSAJERIA_CONFIG');

export type MensajeriaConfig = {
  /**
   * `MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO=true`. Apagado, las comunicaciones se
   * registran pero no salen: es el valor por defecto para que una copia local
   * no escriba a clientes reales.
   */
  envioAutomaticoActivo: boolean;
};
