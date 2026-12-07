import { DatosDocumento } from '../read-models/documento.read-model';

export const DOCUMENTO_CREDITO_QUERY = Symbol('DOCUMENTO_CREDITO_QUERY');

export interface DocumentoCreditoQueryPort {
  /** `null` si el crédito no existe. */
  datosParaDocumento(creditoId: number): Promise<DatosDocumento | null>;
}
