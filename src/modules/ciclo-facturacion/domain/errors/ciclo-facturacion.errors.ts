import { DomainError } from 'src/common/hexagonal/domain-error';

/** El paso paró antes de terminar la zona: queda fallido para retomarlo. */
export class CicloFacturacionInterrumpidoError extends DomainError {
  readonly codigo = 'CICLO_FACTURACION_INTERRUMPIDO';
  readonly tipo = 'CONFLICTO';
  constructor() {
    super('La generación de la zona se interrumpió y se retomará.');
  }
}
