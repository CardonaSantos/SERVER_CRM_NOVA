import {
  DomainError,
  TipoErrorDominio,
} from 'src/common/hexagonal/domain-error';

export class ClienteDatosInvalidosError extends DomainError {
  readonly codigo = 'CLIENTE_DATOS_INVALIDOS';
  readonly tipo: TipoErrorDominio = 'INVALIDO';

  constructor(mensaje: string) {
    super(mensaje);
  }
}

export class ClienteNoEncontradoError extends DomainError {
  readonly codigo = 'CLIENTE_NO_ENCONTRADO';
  readonly tipo: TipoErrorDominio = 'NO_ENCONTRADO';

  constructor() {
    super('Cliente no encontrado.');
  }
}

export class ClienteEliminadoError extends DomainError {
  readonly codigo = 'CLIENTE_ELIMINADO';
  readonly tipo: TipoErrorDominio = 'CONFLICTO';

  constructor() {
    super('El cliente está eliminado.');
  }
}

export class ClienteConAccesoVigenteError extends DomainError {
  readonly codigo = 'CLIENTE_CON_ACCESO_VIGENTE';
  readonly tipo: TipoErrorDominio = 'CONFLICTO';

  constructor() {
    super(
      'El cliente todavía tiene servicio de internet activo. Desinstálalo antes de eliminarlo.',
    );
  }
}

export class ClienteReferenciaInvalidaError extends DomainError {
  readonly codigo = 'CLIENTE_REFERENCIA_INVALIDA';
  readonly tipo: TipoErrorDominio = 'INVALIDO';

  constructor() {
    super(
      'Alguno de los datos seleccionados (zona, plan, sector, servicio, asesor, municipio o router) ya no existe.',
    );
  }
}

export class ClienteModificadoError extends DomainError {
  readonly codigo = 'CLIENTE_MODIFICADO';
  readonly tipo: TipoErrorDominio = 'CONFLICTO';

  constructor() {
    super('El cliente cambió mientras se guardaba. Vuelve a intentarlo.');
  }
}

export class ClienteExclusionCorteError extends DomainError {
  readonly codigo = 'CLIENTE_EXCLUSION_CORTE_INVALIDA';
  readonly tipo: TipoErrorDominio = 'CONFLICTO';

  constructor(excluido: boolean) {
    super(
      excluido
        ? 'El cliente ya está excluido del corte automático.'
        : 'El cliente no está excluido del corte automático.',
    );
  }
}

export class ClienteEstadoDependePppoeError extends DomainError {
  readonly codigo = 'CLIENTE_ESTADO_DEPENDE_PPPOE';
  readonly tipo: TipoErrorDominio = 'CONFLICTO';

  constructor() {
    super(
      'El cliente tiene internet PPPoE: su estado cambia al suspender, reactivar o desinstalar el servicio.',
    );
  }
}

export class ClienteContactoDatosInvalidosError extends DomainError {
  readonly codigo = 'CLIENTE_CONTACTO_DATOS_INVALIDOS';
  readonly tipo: TipoErrorDominio = 'INVALIDO';

  constructor(mensaje: string) {
    super(mensaje);
  }
}

export class ClienteContactoNoEncontradoError extends DomainError {
  readonly codigo = 'CLIENTE_CONTACTO_NO_ENCONTRADO';
  readonly tipo: TipoErrorDominio = 'NO_ENCONTRADO';

  constructor() {
    super('Contacto no encontrado.');
  }
}

export class ClienteContactosLimiteError extends DomainError {
  readonly codigo = 'CLIENTE_CONTACTOS_LIMITE';
  readonly tipo: TipoErrorDominio = 'CONFLICTO';

  constructor(limite: number) {
    super(`Un cliente admite hasta ${limite} contactos además del principal.`);
  }
}

export class ClienteContactoPrincipalError extends DomainError {
  readonly codigo = 'CLIENTE_CONTACTO_PRINCIPAL';
  readonly tipo: TipoErrorDominio = 'CONFLICTO';

  constructor() {
    super('Marca otro número como principal antes de quitar este.');
  }
}

export class ClienteContactoPrincipalRepetidoError extends DomainError {
  readonly codigo = 'CLIENTE_CONTACTO_PRINCIPAL_REPETIDO';
  readonly tipo: TipoErrorDominio = 'INVALIDO';

  constructor() {
    super('Indica un solo número principal.');
  }
}

export class ClienteContactoPrincipalDuplicadoError extends DomainError {
  readonly codigo = 'CLIENTE_CONTACTO_PRINCIPAL_DUPLICADO';
  readonly tipo: TipoErrorDominio = 'CONFLICTO';

  constructor() {
    super(
      'El número principal cambió mientras se guardaba. Vuelve a intentar.',
    );
  }
}

export class ClientePlanDependePppoeError extends DomainError {
  readonly codigo = 'CLIENTE_PLAN_DEPENDE_PPPOE';
  readonly tipo: TipoErrorDominio = 'CONFLICTO';

  constructor() {
    super(
      'El cliente tiene internet PPPoE: cambia su plan con "Cambiar plan", que actualiza también el router.',
    );
  }
}
