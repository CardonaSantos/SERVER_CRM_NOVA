export const ZONA_FACTURACION_CONFIG = Symbol('ZONA_FACTURACION_CONFIG');

export type ZonaFacturacionConfig = {
  /**
   * Hay plantillas de WhatsApp para el aviso de mora y la suspensión
   * (`AVISO_MORA_PLANTILLA`, `SUSPENSION_SERVICIO_PLANTILLA`). Sin ellas una
   * zona no puede pasar a un modo que avisa o corta (C14).
   */
  plantillasCorteConfiguradas: boolean;
};
