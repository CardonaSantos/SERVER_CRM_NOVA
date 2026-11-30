import {
  CodigoRenglonCorte,
  EstadoRenglonCorte,
  ModoLoteCorte,
} from '../enums/lote-corte.enum';
import {
  CobranzaLoteInvalidoError,
  CobranzaRenglonEstadoInvalidoError,
} from '../errors/cobranza.errors';
import { CuentaDeCorte } from '../policies/cuenta-corte.policy';
import { RenglonCorteProps } from '../props/lote-corte.props';
import { CasoMoraEntity } from './caso-mora.entity';

/** Todavía por resolver: ocupan al caso (índice único parcial). */
export const ESTADOS_RENGLON_ACTIVO: readonly EstadoRenglonCorte[] = [
  EstadoRenglonCorte.PENDIENTE,
  EstadoRenglonCorte.EN_PROCESO,
  EstadoRenglonCorte.FALLIDO,
  EstadoRenglonCorte.BLOQUEADO_ROUTER,
];

/** Activos que no están en el router: se pueden excluir, omitir o intentar. */
const ESTADOS_EN_ESPERA: readonly EstadoRenglonCorte[] = [
  EstadoRenglonCorte.PENDIENTE,
  EstadoRenglonCorte.FALLIDO,
  EstadoRenglonCorte.BLOQUEADO_ROUTER,
];

const MENSAJES: Record<CodigoRenglonCorte, string> = {
  [CodigoRenglonCorte.CLIENTE_NO_ELEGIBLE]:
    'El cliente ya no se corta: excluido, desinstalado o inactivo.',
  [CodigoRenglonCorte.ROUTER_SIN_RESPUESTA]:
    'El router no respondió; se intentará de nuevo.',
  [CodigoRenglonCorte.PPPOE_FALLIDA]:
    'La suspensión PPPoE falló. Revise la operación.',
  [CodigoRenglonCorte.REQUIERE_RECUPERACION]:
    'La operación PPPoE quedó a medias y necesita recuperación.',
  [CodigoRenglonCorte.CUENTA_AMBIGUA]:
    'El cliente tiene más de un acceso PPPoE activo.',
  [CodigoRenglonCorte.CUENTA_NO_ACTIVA]:
    'El acceso o la cuenta PPPoE del cliente no está activa.',
  [CodigoRenglonCorte.SIN_CUENTA_PPPOE]:
    'El cliente no tiene cuenta PPPoE: solo se reporta.',
};

/** Un cliente dentro de un lote de corte. */
export class RenglonCorteEntity {
  private constructor(private props: RenglonCorteProps) {}

  /**
   * Renglón para un caso listo: con cuenta cortable queda por cortar (o
   * simulado); sin cuenta solo se reporta; con cuenta ambigua o no activa no
   * aplica. Copia la deuda y si el aviso no llegó.
   */
  static armar(
    input: { caso: CasoMoraEntity; cuenta: CuentaDeCorte; modo: ModoLoteCorte },
    ahora: Date,
  ): RenglonCorteEntity {
    const { caso, cuenta, modo } = input;
    if (caso.id === null) {
      throw new CobranzaLoteInvalidoError('El caso de mora no está guardado.');
    }

    const base: RenglonCorteProps = {
      id: null,
      loteCorteId: null,
      casoMoraId: caso.id,
      clienteId: caso.clienteId,
      accesoInternetId: null,
      cuentaPppoeId: null,
      mikrotikRouterId: null,
      estado: EstadoRenglonCorte.PENDIENTE,
      facturasVencidas: caso.facturasVencidas,
      montoVencido: caso.montoVencido,
      sinAviso: caso.sinAviso,
      intentos: 0,
      pppoeOperacionId: null,
      errorCodigo: null,
      errorMensaje: null,
      excluidoPorId: null,
      excluidoEn: null,
      motivoExclusion: null,
      creadoEn: new Date(ahora),
      actualizadoEn: new Date(ahora),
    };

    if (cuenta.resultado === 'SIN_CUENTA') {
      return new RenglonCorteEntity({
        ...base,
        estado: EstadoRenglonCorte.SIN_CUENTA_PPPOE,
        ...error(CodigoRenglonCorte.SIN_CUENTA_PPPOE),
      });
    }

    const acceso = cuenta.acceso;
    const conCuenta = {
      ...base,
      accesoInternetId: acceso?.accesoInternetId ?? null,
      cuentaPppoeId: acceso?.cuentaPppoeId ?? null,
      mikrotikRouterId: acceso?.mikrotikRouterId ?? null,
    };

    if (cuenta.resultado === 'NO_APLICA') {
      return new RenglonCorteEntity({
        ...conCuenta,
        estado: EstadoRenglonCorte.OMITIDO_NO_APLICA,
        ...error(cuenta.codigo),
      });
    }

    return new RenglonCorteEntity({
      ...conCuenta,
      estado:
        modo === ModoLoteCorte.SIMULACION
          ? EstadoRenglonCorte.SIMULADO
          : EstadoRenglonCorte.PENDIENTE,
    });
  }

  static hydrate(props: RenglonCorteProps): RenglonCorteEntity {
    if (props.id !== null && (!Number.isInteger(props.id) || props.id <= 0)) {
      throw new CobranzaLoteInvalidoError();
    }
    return new RenglonCorteEntity({ ...props });
  }

  /** Toma el renglón para cortar: cuenta un intento. */
  iniciar(fecha: Date): void {
    this.asegurar(ESTADOS_EN_ESPERA);
    this.props.estado = EstadoRenglonCorte.EN_PROCESO;
    this.props.intentos += 1;
    this.tocar(fecha);
  }

  /** La cuenta vigente al momento de cortar. */
  usarCuenta(acceso: {
    accesoInternetId: number;
    cuentaPppoeId: number | null;
    mikrotikRouterId: number | null;
  }): void {
    this.props.accesoInternetId = acceso.accesoInternetId;
    this.props.cuentaPppoeId = acceso.cuentaPppoeId;
    this.props.mikrotikRouterId = acceso.mikrotikRouterId;
  }

  suspendido(pppoeOperacionId: number | null, fecha: Date): void {
    this.asegurar(ESTADOS_RENGLON_ACTIVO);
    this.props.estado = EstadoRenglonCorte.SUSPENDIDO;
    this.props.pppoeOperacionId =
      pppoeOperacionId ?? this.props.pppoeOperacionId;
    this.props.errorCodigo = null;
    this.props.errorMensaje = null;
    this.tocar(fecha);
  }

  fallido(
    codigo: CodigoRenglonCorte,
    pppoeOperacionId: number | null,
    fecha: Date,
  ): void {
    this.asegurar([EstadoRenglonCorte.EN_PROCESO]);
    this.props.estado =
      codigo === CodigoRenglonCorte.ROUTER_SIN_RESPUESTA
        ? EstadoRenglonCorte.BLOQUEADO_ROUTER
        : EstadoRenglonCorte.FALLIDO;
    this.props.pppoeOperacionId =
      pppoeOperacionId ?? this.props.pppoeOperacionId;
    Object.assign(this.props, error(codigo));
    this.tocar(fecha);
  }

  /** Su router ya falló en esta corrida: no se intenta, pero cuenta. */
  bloquearSinIntentar(fecha: Date): void {
    this.asegurar(ESTADOS_EN_ESPERA);
    this.props.estado = EstadoRenglonCorte.BLOQUEADO_ROUTER;
    this.props.intentos += 1;
    Object.assign(this.props, error(CodigoRenglonCorte.ROUTER_SIN_RESPUESTA));
    this.tocar(fecha);
  }

  omitirPagado(fecha: Date): void {
    this.asegurar(ESTADOS_RENGLON_ACTIVO);
    this.props.estado = EstadoRenglonCorte.OMITIDO_PAGADO;
    this.props.errorCodigo = null;
    this.props.errorMensaje = null;
    this.tocar(fecha);
  }

  omitir(codigo: CodigoRenglonCorte, fecha: Date): void {
    this.asegurar(ESTADOS_RENGLON_ACTIVO);
    this.props.estado =
      codigo === CodigoRenglonCorte.SIN_CUENTA_PPPOE
        ? EstadoRenglonCorte.SIN_CUENTA_PPPOE
        : EstadoRenglonCorte.OMITIDO_NO_APLICA;
    Object.assign(this.props, error(codigo));
    this.tocar(fecha);
  }

  /** Lo saca del corte. `usuarioId` null: lo hizo el sistema. */
  excluir(usuarioId: number | null, motivo: string, fecha: Date): void {
    this.asegurar(ESTADOS_EN_ESPERA);
    const texto = motivo.trim();
    if (texto.length < 5 || texto.length > 500) {
      throw new CobranzaLoteInvalidoError(
        'El motivo debe tener entre 5 y 500 caracteres.',
      );
    }
    this.props.estado = EstadoRenglonCorte.EXCLUIDO;
    this.props.excluidoPorId = usuarioId;
    this.props.excluidoEn = new Date(fecha);
    this.props.motivoExclusion = texto;
    this.tocar(fecha);
  }

  /**
   * Vuelve a la cola aunque haya agotado los intentos; el contador no se
   * reinicia porque forma la clave de idempotencia.
   */
  reintentar(fecha: Date): void {
    this.asegurar([
      EstadoRenglonCorte.FALLIDO,
      EstadoRenglonCorte.BLOQUEADO_ROUTER,
    ]);
    this.props.estado = EstadoRenglonCorte.PENDIENTE;
    this.tocar(fecha);
  }

  /** Lo que la ejecución toma: pendiente, en vuelo o fallido con intentos. */
  porEjecutar(maximoIntentos: number): boolean {
    const { estado, intentos } = this.props;
    if (
      estado === EstadoRenglonCorte.PENDIENTE ||
      estado === EstadoRenglonCorte.EN_PROCESO
    ) {
      return true;
    }
    return ESTADOS_EN_ESPERA.includes(estado) && intentos < maximoIntentos;
  }

  get activo(): boolean {
    return ESTADOS_RENGLON_ACTIVO.includes(this.props.estado);
  }

  get id(): number | null {
    return this.props.id;
  }

  get loteCorteId(): number | null {
    return this.props.loteCorteId;
  }

  get clienteId(): number {
    return this.props.clienteId;
  }

  get intentos(): number {
    return this.props.intentos;
  }

  get mikrotikRouterId(): number | null {
    return this.props.mikrotikRouterId;
  }

  get cuentaPppoeId(): number | null {
    return this.props.cuentaPppoeId;
  }

  get pppoeOperacionId(): number | null {
    return this.props.pppoeOperacionId;
  }

  private asegurar(estados: readonly EstadoRenglonCorte[]): void {
    if (!estados.includes(this.props.estado)) {
      throw new CobranzaRenglonEstadoInvalidoError(
        this.props.estado === EstadoRenglonCorte.EN_PROCESO
          ? 'El corte de este cliente está en curso.'
          : undefined,
      );
    }
  }

  private tocar(fecha: Date): void {
    this.props.actualizadoEn = new Date(fecha);
  }

  /** Por cortar o simulado: su caso pasa a la cola y no vuelve a listarse. */
  get ocupaAlCaso(): boolean {
    return (
      this.props.estado === EstadoRenglonCorte.PENDIENTE ||
      this.props.estado === EstadoRenglonCorte.SIMULADO
    );
  }

  get porCortar(): boolean {
    return this.props.estado === EstadoRenglonCorte.PENDIENTE;
  }

  get casoMoraId(): number {
    return this.props.casoMoraId;
  }

  get estado(): EstadoRenglonCorte {
    return this.props.estado;
  }

  toPrimitives(): RenglonCorteProps {
    return {
      ...this.props,
      excluidoEn: this.props.excluidoEn && new Date(this.props.excluidoEn),
      creadoEn: new Date(this.props.creadoEn),
      actualizadoEn: new Date(this.props.actualizadoEn),
    };
  }
}

function error(codigo: CodigoRenglonCorte) {
  return { errorCodigo: codigo, errorMensaje: MENSAJES[codigo] };
}
