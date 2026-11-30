import {
  EstadoAvisoMora,
  EstadoCasoMora,
  MotivoCierreCasoMora,
} from '../enums/caso-mora.enum';
import {
  CobranzaCasoEstadoInvalidoError,
  CobranzaCasoInvalidoError,
} from '../errors/cobranza.errors';
import {
  calcularCortarDesde,
  graciaTerminada,
} from '../policies/gracia.policy';
import {
  AbrirCasoMoraProps,
  CasoMoraProps,
  CerrarCasoMoraProps,
} from '../props/caso-mora.props';

const MAXIMO_DIAS_GRACIA = 30;
const MOTIVO_MINIMO = 5;
const MOTIVO_MAXIMO = 500;

/** Cierres que cuentan como resueltos; el resto cancela el caso. */
const MOTIVOS_RESUELTO: readonly MotivoCierreCasoMora[] = [
  MotivoCierreCasoMora.PAGO,
  MotivoCierreCasoMora.REACTIVADO,
];

/**
 * Seguimiento de un cliente en mora: se abre al llegar al umbral, espera el
 * aviso y la gracia, entra a un lote y termina resuelto o cancelado. El umbral
 * y la gracia se congelan al abrir.
 */
export class CasoMoraEntity {
  private constructor(private props: CasoMoraProps) {}

  static abrir(input: AbrirCasoMoraProps, ahora: Date): CasoMoraEntity {
    validarApertura(input);

    return new CasoMoraEntity({
      id: null,
      clienteId: input.clienteId,
      facturacionZonaId: input.facturacionZonaId,
      estado: EstadoCasoMora.ABIERTO,
      facturasVencidas: input.facturasVencidas,
      montoVencido: redondear(input.montoVencido),
      facturaMasAntiguaId: input.facturaMasAntiguaId,
      umbralAplicado: input.umbral,
      diasGraciaAplicados: input.diasGracia,
      estadoAviso: input.simulado
        ? EstadoAvisoMora.OMITIDO_SIMULACION
        : EstadoAvisoMora.PENDIENTE,
      avisoEnviadoEn: null,
      avisoPrimerIntentoEn: null,
      // En simulación la gracia corre desde la detección: las mismas fechas que en real.
      cortarDesde: input.simulado
        ? calcularCortarDesde(input.fechaOperativa, input.diasGracia)
        : null,
      suspendidoEn: null,
      cerradoEn: null,
      motivoCierre: null,
      cerradoPorId: null,
      comentarioCierre: null,
      creadoEn: new Date(ahora),
      actualizadoEn: new Date(ahora),
    });
  }

  static hydrate(props: CasoMoraProps): CasoMoraEntity {
    if (props.id !== null && (!Number.isInteger(props.id) || props.id <= 0)) {
      throw new CobranzaCasoInvalidoError();
    }
    return new CasoMoraEntity({ ...props });
  }

  /** Meta aceptó el aviso: la gracia corre desde la fecha de envío. */
  registrarAvisoEnviado(
    enviadaEn: Date,
    fechaEnvio: string,
    ahora: Date,
  ): void {
    this.asegurarAvisoPendiente();
    this.props.estadoAviso = EstadoAvisoMora.ENVIADO;
    this.props.avisoEnviadoEn = new Date(enviadaEn);
    this.props.cortarDesde = calcularCortarDesde(
      fechaEnvio,
      this.props.diasGraciaAplicados,
    );
    this.props.actualizadoEn = new Date(ahora);
  }

  /** No llegó en 24 h (o no hay WhatsApp): la gracia corre desde el primer intento (C5). */
  registrarAvisoNoEntregable(
    primerIntentoEn: Date,
    fechaPrimerIntento: string,
    ahora: Date,
  ): void {
    this.asegurarAvisoPendiente();
    this.props.estadoAviso = EstadoAvisoMora.NO_ENTREGABLE;
    this.props.avisoPrimerIntentoEn = new Date(primerIntentoEn);
    this.props.cortarDesde = calcularCortarDesde(
      fechaPrimerIntento,
      this.props.diasGraciaAplicados,
    );
    this.props.actualizadoEn = new Date(ahora);
  }

  /** Con aviso (o simulado), gracia terminada y todavía abierto. */
  listoParaLote(hoy: string): boolean {
    return (
      this.props.estado === EstadoCasoMora.ABIERTO &&
      this.props.estadoAviso !== EstadoAvisoMora.PENDIENTE &&
      graciaTerminada(this.props.cortarDesde, hoy)
    );
  }

  /** Entró a un lote (en simulación, quedó listado y no vuelve a listarse). */
  pasarACola(hoy: string, ahora: Date): void {
    if (!this.listoParaLote(hoy)) {
      throw new CobranzaCasoEstadoInvalidoError(
        'El caso todavía no puede entrar a un lote de corte.',
      );
    }
    this.props.estado = EstadoCasoMora.EN_COLA;
    this.props.actualizadoEn = new Date(ahora);
  }

  /**
   * Cierra el caso. Se cierra abierto, o en cola si es simulado (su renglón
   * ya terminó). Un caso real en un lote se resuelve desde el lote. La
   * cancelación manual exige un motivo de 5 a 500 caracteres.
   */
  cerrar(input: CerrarCasoMoraProps): void {
    if (!this.admiteCierre) {
      throw new CobranzaCasoEstadoInvalidoError(
        this.props.estado === EstadoCasoMora.EN_COLA
          ? 'El caso ya está en un lote de corte: exclúyalo del lote.'
          : 'El caso de mora ya no está abierto.',
      );
    }

    const comentario = input.comentario?.trim() || null;
    if (
      input.motivo === MotivoCierreCasoMora.CANCELADO_MANUAL &&
      (!comentario ||
        comentario.length < MOTIVO_MINIMO ||
        comentario.length > MOTIVO_MAXIMO)
    ) {
      throw new CobranzaCasoInvalidoError(
        `El motivo debe tener entre ${MOTIVO_MINIMO} y ${MOTIVO_MAXIMO} caracteres.`,
      );
    }

    this.props.estado = MOTIVOS_RESUELTO.includes(input.motivo)
      ? EstadoCasoMora.RESUELTO
      : EstadoCasoMora.CANCELADO;
    this.props.motivoCierre = input.motivo;
    this.props.cerradoEn = new Date(input.fecha);
    this.props.cerradoPorId = input.usuarioId;
    this.props.comentarioCierre = comentario;
    this.props.actualizadoEn = new Date(input.fecha);
  }

  /** El router confirmó el corte. */
  marcarSuspendido(fecha: Date): void {
    this.asegurarEnLoteReal();
    this.props.estado = EstadoCasoMora.SUSPENDIDO;
    this.props.suspendidoEn = new Date(fecha);
    this.props.actualizadoEn = new Date(fecha);
  }

  /** Salió del lote sin cortarse: puede entrar al de otro día. */
  volverAAbierto(fecha: Date): void {
    this.asegurarEnLoteReal();
    this.props.estado = EstadoCasoMora.ABIERTO;
    this.props.actualizadoEn = new Date(fecha);
  }

  /** Al revalidar su renglón ya no corresponde cortar (pagó, excluido…). */
  cerrarDesdeLote(motivo: MotivoCierreCasoMora, fecha: Date): void {
    this.asegurarEnLoteReal();
    this.props.estado = MOTIVOS_RESUELTO.includes(motivo)
      ? EstadoCasoMora.RESUELTO
      : EstadoCasoMora.CANCELADO;
    this.props.motivoCierre = motivo;
    this.props.cerradoEn = new Date(fecha);
    this.props.actualizadoEn = new Date(fecha);
  }

  /** Revisión diaria: la oficina lo reconectó o ya no es cliente (§5.4). */
  cerrarSuspendido(motivo: MotivoCierreCasoMora, fecha: Date): void {
    if (this.props.estado !== EstadoCasoMora.SUSPENDIDO) {
      throw new CobranzaCasoEstadoInvalidoError('El caso no está suspendido.');
    }
    this.props.estado = MOTIVOS_RESUELTO.includes(motivo)
      ? EstadoCasoMora.RESUELTO
      : EstadoCasoMora.CANCELADO;
    this.props.motivoCierre = motivo;
    this.props.cerradoEn = new Date(fecha);
    this.props.actualizadoEn = new Date(fecha);
  }

  get avisoEnviadoEn(): Date | null {
    return this.props.avisoEnviadoEn && new Date(this.props.avisoEnviadoEn);
  }

  get admiteCierre(): boolean {
    return (
      this.props.estado === EstadoCasoMora.ABIERTO ||
      (this.props.estado === EstadoCasoMora.EN_COLA && this.simulado)
    );
  }

  get id(): number | null {
    return this.props.id;
  }

  get clienteId(): number {
    return this.props.clienteId;
  }

  get facturacionZonaId(): number {
    return this.props.facturacionZonaId;
  }

  get estado(): EstadoCasoMora {
    return this.props.estado;
  }

  get estadoAviso(): EstadoAvisoMora {
    return this.props.estadoAviso;
  }

  get simulado(): boolean {
    return this.props.estadoAviso === EstadoAvisoMora.OMITIDO_SIMULACION;
  }

  /** El aviso de mora no se pudo entregar (C5). */
  get sinAviso(): boolean {
    return this.props.estadoAviso === EstadoAvisoMora.NO_ENTREGABLE;
  }

  get umbralAplicado(): number {
    return this.props.umbralAplicado;
  }

  get diasGraciaAplicados(): number {
    return this.props.diasGraciaAplicados;
  }

  get facturasVencidas(): number {
    return this.props.facturasVencidas;
  }

  get montoVencido(): number {
    return this.props.montoVencido;
  }

  get cortarDesde(): string | null {
    return this.props.cortarDesde;
  }

  toPrimitives(): CasoMoraProps {
    const copia = (f: Date | null) => f && new Date(f);
    return {
      ...this.props,
      avisoEnviadoEn: copia(this.props.avisoEnviadoEn),
      avisoPrimerIntentoEn: copia(this.props.avisoPrimerIntentoEn),
      suspendidoEn: copia(this.props.suspendidoEn),
      cerradoEn: copia(this.props.cerradoEn),
      creadoEn: new Date(this.props.creadoEn),
      actualizadoEn: new Date(this.props.actualizadoEn),
    };
  }

  private asegurarEnLoteReal(): void {
    if (this.props.estado !== EstadoCasoMora.EN_COLA || this.simulado) {
      throw new CobranzaCasoEstadoInvalidoError(
        'El caso no está en un lote de corte.',
      );
    }
  }

  private asegurarAvisoPendiente(): void {
    if (
      this.props.estado !== EstadoCasoMora.ABIERTO ||
      this.props.estadoAviso !== EstadoAvisoMora.PENDIENTE
    ) {
      throw new CobranzaCasoEstadoInvalidoError(
        'El aviso de mora del caso ya no está pendiente.',
      );
    }
  }
}

function validarApertura(input: AbrirCasoMoraProps): void {
  const enteroPositivo = (n: number) => Number.isInteger(n) && n > 0;
  if (
    !enteroPositivo(input.clienteId) ||
    !enteroPositivo(input.facturacionZonaId) ||
    !enteroPositivo(input.umbral) ||
    !Number.isInteger(input.facturasVencidas) ||
    input.facturasVencidas < input.umbral
  ) {
    throw new CobranzaCasoInvalidoError(
      'Un caso de mora se abre con al menos las facturas vencidas de la zona.',
    );
  }
  if (
    !Number.isInteger(input.diasGracia) ||
    input.diasGracia < 0 ||
    input.diasGracia > MAXIMO_DIAS_GRACIA
  ) {
    throw new CobranzaCasoInvalidoError(
      `Los días de gracia deben estar entre 0 y ${MAXIMO_DIAS_GRACIA}.`,
    );
  }
  if (!Number.isFinite(input.montoVencido) || input.montoVencido < 0) {
    throw new CobranzaCasoInvalidoError('El monto vencido no es válido.');
  }
}

function redondear(monto: number): number {
  return Math.round(monto * 100) / 100;
}
