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

export class PlantillaLegalNoEncontradaError extends DomainError {
  readonly codigo = 'PLANTILLA_LEGAL_NO_ENCONTRADA';
  readonly tipo = 'NO_ENCONTRADO';
  constructor() {
    super('Plantilla legal no encontrada.');
  }
}

export class PlantillaLegalVariablesDesconocidasError extends DomainError {
  readonly codigo = 'PLANTILLA_LEGAL_VARIABLES_DESCONOCIDAS';
  readonly tipo = 'INVALIDO';
  constructor(claves: string[]) {
    super(`La plantilla usa variables que no existen: ${claves.join(', ')}.`);
  }
}

export class PlantillaLegalNoEsContratoError extends DomainError {
  readonly codigo = 'PLANTILLA_LEGAL_NO_ES_CONTRATO';
  readonly tipo = 'CONFLICTO';
  constructor() {
    super('Solo una plantilla de contrato puede generar el contrato.');
  }
}

export class PlantillaLegalInactivaError extends DomainError {
  readonly codigo = 'PLANTILLA_LEGAL_INACTIVA';
  readonly tipo = 'CONFLICTO';
  constructor() {
    super('La plantilla está desactivada.');
  }
}

export class CreditoContratoNoEncontradoError extends DomainError {
  readonly codigo = 'CREDITO_CONTRATO_NO_ENCONTRADO';
  readonly tipo = 'NO_ENCONTRADO';
  constructor() {
    super('El crédito todavía no tiene contrato.');
  }
}

export class CreditoContratoYaExisteError extends DomainError {
  readonly codigo = 'CREDITO_CONTRATO_YA_EXISTE';
  readonly tipo = 'CONFLICTO';
  constructor() {
    super('El crédito ya tiene contrato: bórralo para generar otro.');
  }
}
