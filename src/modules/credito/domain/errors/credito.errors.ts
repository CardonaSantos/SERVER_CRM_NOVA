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

export class CreditoCuotaNoEncontradaError extends DomainError {
  readonly codigo = 'CREDITO_CUOTA_NO_ENCONTRADA';
  readonly tipo = 'NO_ENCONTRADO';
  constructor() {
    super('La cuota no pertenece a este crédito.');
  }
}

export class CreditoPagoNoEncontradoError extends DomainError {
  readonly codigo = 'CREDITO_PAGO_NO_ENCONTRADO';
  readonly tipo = 'NO_ENCONTRADO';
  constructor() {
    super('El pago no pertenece a este crédito.');
  }
}

export class CreditoMoraNoEncontradaError extends DomainError {
  readonly codigo = 'CREDITO_MORA_NO_ENCONTRADA';
  readonly tipo = 'NO_ENCONTRADO';
  constructor() {
    super('La mora no pertenece a este crédito.');
  }
}

export class CreditoNoAceptaPagosError extends DomainError {
  readonly codigo = 'CREDITO_NO_ACEPTA_PAGOS';
  readonly tipo = 'CONFLICTO';
  constructor() {
    super('Un crédito completado o cancelado no recibe pagos.');
  }
}

export class CreditoCanceladoError extends DomainError {
  readonly codigo = 'CREDITO_CANCELADO';
  readonly tipo = 'CONFLICTO';
  constructor() {
    super('El crédito está cancelado: no se pueden cambiar sus pagos.');
  }
}

export class CreditoPagoMontoInvalidoError extends DomainError {
  readonly codigo = 'CREDITO_PAGO_MONTO_INVALIDO';
  readonly tipo = 'INVALIDO';
  constructor() {
    super('El monto del pago debe ser mayor a 0.');
  }
}

export class CreditoPagoExcedeSaldoError extends DomainError {
  readonly codigo = 'CREDITO_PAGO_EXCEDE_SALDO';
  readonly tipo = 'INVALIDO';
  constructor(saldo: number) {
    super(`El monto excede el saldo de la cuota (Q ${saldo.toFixed(2)}).`);
  }
}

export class CreditoPagoFechaFuturaError extends DomainError {
  readonly codigo = 'CREDITO_PAGO_FECHA_FUTURA';
  readonly tipo = 'INVALIDO';
  constructor() {
    super('La fecha del pago no puede ser posterior a hoy.');
  }
}

export class CreditoMoraYaPagadaError extends DomainError {
  readonly codigo = 'CREDITO_MORA_YA_PAGADA';
  readonly tipo = 'CONFLICTO';
  constructor() {
    super('Esa mora ya está pagada.');
  }
}

export class CreditoEngancheInvalidoError extends DomainError {
  readonly codigo = 'CREDITO_ENGANCHE_INVALIDO';
  readonly tipo = 'INVALIDO';
  constructor() {
    super('El enganche debe ser menor que el monto del crédito.');
  }
}

/** El plan de cuotas no cuadra: el mensaje dice qué falló. */
export class CreditoPlanInvalidoError extends DomainError {
  readonly codigo = 'CREDITO_PLAN_INVALIDO';
  readonly tipo = 'INVALIDO';
  constructor(detalle: string) {
    super(detalle);
  }
}

export class CreditoExpedienteNoEncontradoError extends DomainError {
  readonly codigo = 'CREDITO_EXPEDIENTE_NO_ENCONTRADO';
  readonly tipo = 'NO_ENCONTRADO';
  constructor() {
    super('El cliente todavía no tiene expediente.');
  }
}

export class CreditoArchivoNoEncontradoError extends DomainError {
  readonly codigo = 'CREDITO_ARCHIVO_NO_ENCONTRADO';
  readonly tipo = 'NO_ENCONTRADO';
  constructor() {
    super('El archivo no existe en el expediente.');
  }
}

/** Un archivo del expediente no cumple las reglas: el mensaje dice cuál. */
export class CreditoArchivoInvalidoError extends DomainError {
  readonly codigo = 'CREDITO_ARCHIVO_INVALIDO';
  readonly tipo = 'INVALIDO';
  constructor(detalle: string) {
    super(detalle);
  }
}

export class CreditoExpedienteLlenoError extends DomainError {
  readonly codigo = 'CREDITO_EXPEDIENTE_LLENO';
  readonly tipo = 'CONFLICTO';
  constructor(maximo: number) {
    super(`El expediente admite hasta ${maximo} archivos.`);
  }
}
