import { DomainError } from 'src/common/hexagonal/domain-error';

export class CobranzaCasoInvalidoError extends DomainError {
  readonly codigo = 'COBRANZA_CASO_INVALIDO';
  readonly tipo = 'INVALIDO';
  constructor(mensaje = 'Los datos del caso de mora no son válidos.') {
    super(mensaje);
  }
}

export class CobranzaCasoNoEncontradoError extends DomainError {
  readonly codigo = 'COBRANZA_CASO_NO_ENCONTRADO';
  readonly tipo = 'NO_ENCONTRADO';
  constructor() {
    super('El caso de mora no existe.');
  }
}

/** El caso no admite la operación en su estado, o cambió mientras tanto. */
export class CobranzaCasoEstadoInvalidoError extends DomainError {
  readonly codigo = 'COBRANZA_CASO_ESTADO_INVALIDO';
  readonly tipo = 'CONFLICTO';
  constructor(
    mensaje = 'El caso de mora cambió de estado; vuelva a cargarlo.',
  ) {
    super(mensaje);
  }
}

/** El cliente ya tiene un caso de mora abierto. */
export class CobranzaCasoYaAbiertoError extends DomainError {
  readonly codigo = 'COBRANZA_CASO_YA_ABIERTO';
  readonly tipo = 'CONFLICTO';
  constructor() {
    super('El cliente ya tiene un caso de mora abierto.');
  }
}

export class CobranzaLoteInvalidoError extends DomainError {
  readonly codigo = 'COBRANZA_LOTE_INVALIDO';
  readonly tipo = 'INVALIDO';
  constructor(mensaje = 'Los datos del lote de corte no son válidos.') {
    super(mensaje);
  }
}

export class CobranzaLoteNoEncontradoError extends DomainError {
  readonly codigo = 'COBRANZA_LOTE_NO_ENCONTRADO';
  readonly tipo = 'NO_ENCONTRADO';
  constructor() {
    super('El lote de corte no existe.');
  }
}

/** Ya hay un lote de la jornada para esa zona y día. */
export class CobranzaLoteYaArmadoError extends DomainError {
  readonly codigo = 'COBRANZA_LOTE_YA_ARMADO';
  readonly tipo = 'CONFLICTO';
  constructor() {
    super('La zona ya tiene su lote de corte de ese día.');
  }
}

/** Falta la plantilla de aviso de mora: la zona no puede avisar (C14). */
export class CobranzaPlantillaNoConfiguradaError extends DomainError {
  readonly codigo = 'COBRANZA_PLANTILLA_NO_CONFIGURADA';
  readonly tipo = 'CONFLICTO';
  constructor() {
    super(
      'Falta la plantilla de aviso de mora: la zona no puede avisar ni cortar.',
    );
  }
}

/** El lote no admite la operación en su estado, o cambió mientras tanto. */
export class CobranzaLoteEstadoInvalidoError extends DomainError {
  readonly codigo = 'COBRANZA_LOTE_ESTADO_INVALIDO';
  readonly tipo = 'CONFLICTO';
  constructor(
    mensaje = 'El lote de corte cambió de estado; vuelva a cargarlo.',
  ) {
    super(mensaje);
  }
}

export class CobranzaRenglonNoEncontradoError extends DomainError {
  readonly codigo = 'COBRANZA_RENGLON_NO_ENCONTRADO';
  readonly tipo = 'NO_ENCONTRADO';
  constructor() {
    super('El cliente no está en ese lote de corte.');
  }
}

export class CobranzaRenglonEstadoInvalidoError extends DomainError {
  readonly codigo = 'COBRANZA_RENGLON_ESTADO_INVALIDO';
  readonly tipo = 'CONFLICTO';
  constructor(
    mensaje = 'El cliente del lote cambió de estado; vuelva a cargarlo.',
  ) {
    super(mensaje);
  }
}

/** La zona ya no está en un modo que corte. */
export class CobranzaModoNoPermitidoError extends DomainError {
  readonly codigo = 'COBRANZA_MODO_NO_PERMITIDO';
  readonly tipo = 'CONFLICTO';
  constructor() {
    super('La zona ya no está en un modo que permita cortar.');
  }
}
