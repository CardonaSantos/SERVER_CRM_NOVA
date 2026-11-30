export const COBRANZA_CONFIG = Symbol('COBRANZA_CONFIG');

export type CobranzaConfig = {
  /**
   * Plantilla de WhatsApp del aviso de mora (`AVISO_MORA_PLANTILLA`); null si
   * no está configurada. Sin ella una zona en modo real no avisa (C14).
   */
  plantillaAvisoMora: string | null;
};
