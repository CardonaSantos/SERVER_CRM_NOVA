import { DomainError } from 'src/common/hexagonal/domain-error';

export class CreditoNoEncontradoError extends DomainError {
  readonly codigo = 'CREDITO_NO_ENCONTRADO';
  readonly tipo = 'NO_ENCONTRADO';
  constructor() {
    super('Crédito no encontrado.');
  }
}

export class CreditoClienteNoEncontradoError extends DomainError {
  readonly codigo = 'CREDITO_CLIENTE_NO_ENCONTRADO';
  readonly tipo = 'NO_ENCONTRADO';
  constructor() {
    super('Cliente no encontrado.');
  }
}
