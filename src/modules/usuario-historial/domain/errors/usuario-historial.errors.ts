import { DomainError } from 'src/common/hexagonal/domain-error';

export class HistorialUsuarioNoEncontradoError extends DomainError {
  readonly codigo = 'USUARIO_NO_ENCONTRADO';
  readonly tipo = 'NO_ENCONTRADO';
  constructor() {
    super('Usuario no encontrado.');
  }
}

export class HistorialFiltroInvalidoError extends DomainError {
  readonly codigo = 'USUARIO_HISTORIAL_FILTRO_INVALIDO';
  readonly tipo = 'INVALIDO';
  constructor(mensaje: string) {
    super(mensaje);
  }
}

export class HistorialDemasiadoGrandeError extends DomainError {
  readonly codigo = 'USUARIO_HISTORIAL_DEMASIADO_GRANDE';
  readonly tipo = 'INVALIDO';
  constructor(maximo: number) {
    super(
      `Son más de ${maximo} registros para un solo archivo. Acote las fechas y vuelva a exportar.`,
    );
  }
}
