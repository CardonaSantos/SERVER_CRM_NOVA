import {
  EstadoLoteCorte,
  ModoLoteCorte,
  OrigenLoteCorte,
} from '../enums/lote-corte.enum';
import {
  CobranzaLoteEstadoInvalidoError,
  CobranzaLoteInvalidoError,
} from '../errors/cobranza.errors';
import { ArmarLoteCorteProps, LoteCorteProps } from '../props/lote-corte.props';
import { RenglonCorteEntity } from './renglon-corte.entity';

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Lista de clientes a cortar en una zona y fecha. La simulación nace
 * completada; en real, sin nada por cortar también; con algo por cortar
 * espera aprobación, salvo en zonas automáticas, donde nace aprobado.
 */
export class LoteCorteEntity {
  private constructor(private props: LoteCorteProps) {}

  static armar(
    input: ArmarLoteCorteProps,
    renglones: readonly RenglonCorteEntity[],
    ahora: Date,
  ): LoteCorteEntity {
    if (
      !Number.isInteger(input.facturacionZonaId) ||
      input.facturacionZonaId <= 0 ||
      !FORMATO_FECHA.test(input.fechaOperativa)
    ) {
      throw new CobranzaLoteInvalidoError();
    }
    if (renglones.length === 0) {
      throw new CobranzaLoteInvalidoError(
        'Un lote de corte necesita al menos un cliente.',
      );
    }
    if (input.origen === OrigenLoteCorte.MANUAL && !input.creadoPorId) {
      throw new CobranzaLoteInvalidoError(
        'Un lote manual necesita a quien lo crea.',
      );
    }

    const hayPorCortar = renglones.some((r) => r.porCortar);
    const estado =
      input.modo === ModoLoteCorte.SIMULACION || !hayPorCortar
        ? EstadoLoteCorte.COMPLETADO
        : input.automatico
          ? EstadoLoteCorte.APROBADO
          : EstadoLoteCorte.PENDIENTE_APROBACION;

    return new LoteCorteEntity({
      id: null,
      facturacionZonaId: input.facturacionZonaId,
      fechaOperativa: input.fechaOperativa,
      origen: input.origen,
      modo: input.modo,
      estado,
      creadoPorId: input.creadoPorId,
      aprobadoPorId: null,
      aprobadoEn: estado === EstadoLoteCorte.APROBADO ? new Date(ahora) : null,
      ejecutadoPorId: null,
      ejecucionIniciadaEn: null,
      ejecucionTerminadaEn: null,
      canceladoPorId: null,
      canceladoEn: null,
      motivoCancelacion: null,
      creadoEn: new Date(ahora),
      actualizadoEn: new Date(ahora),
    });
  }

  static hydrate(props: LoteCorteProps): LoteCorteEntity {
    if (props.id !== null && (!Number.isInteger(props.id) || props.id <= 0)) {
      throw new CobranzaLoteInvalidoError();
    }
    return new LoteCorteEntity({ ...props });
  }

  /** Autoriza el corte; lo ejecuta la jornada o el siguiente repaso. */
  aprobar(usuarioId: number, fecha: Date): void {
    this.asegurar(
      [EstadoLoteCorte.PENDIENTE_APROBACION],
      'El lote no está pendiente de aprobación.',
    );
    this.props.estado = EstadoLoteCorte.APROBADO;
    this.props.aprobadoPorId = usuarioId;
    this.props.aprobadoEn = new Date(fecha);
    this.props.actualizadoEn = new Date(fecha);
  }

  /** `usuarioId` null: lo canceló el sistema. */
  cancelar(input: {
    usuarioId: number | null;
    motivo: string;
    fecha: Date;
  }): void {
    this.asegurar(
      [
        EstadoLoteCorte.PENDIENTE_APROBACION,
        EstadoLoteCorte.APROBADO,
        EstadoLoteCorte.COMPLETADO_CON_PENDIENTES,
      ],
      this.props.estado === EstadoLoteCorte.EN_EJECUCION
        ? 'El lote se está ejecutando; espere a que termine.'
        : 'El lote ya no se puede cancelar.',
    );
    const motivo = input.motivo.trim();
    if (motivo.length < 5 || motivo.length > 500) {
      throw new CobranzaLoteInvalidoError(
        'El motivo debe tener entre 5 y 500 caracteres.',
      );
    }
    this.props.estado = EstadoLoteCorte.CANCELADO;
    this.props.canceladoPorId = input.usuarioId;
    this.props.canceladoEn = new Date(input.fecha);
    this.props.motivoCancelacion = motivo;
    this.props.actualizadoEn = new Date(input.fecha);
  }

  /** Reclama el lote. `EN_EJECUCION` solo se retoma si quedó abandonado. */
  iniciarEjecucion(fecha: Date): void {
    this.asegurar(
      [
        EstadoLoteCorte.APROBADO,
        EstadoLoteCorte.COMPLETADO_CON_PENDIENTES,
        EstadoLoteCorte.EN_EJECUCION,
      ],
      'El lote no está aprobado.',
    );
    this.props.estado = EstadoLoteCorte.EN_EJECUCION;
    this.props.ejecucionIniciadaEn ??= new Date(fecha);
    this.props.actualizadoEn = new Date(fecha);
  }

  terminarEjecucion(hayPendientes: boolean, fecha: Date): void {
    this.asegurar(
      [EstadoLoteCorte.EN_EJECUCION, EstadoLoteCorte.COMPLETADO_CON_PENDIENTES],
      'El lote no se está ejecutando.',
    );
    this.props.estado = hayPendientes
      ? EstadoLoteCorte.COMPLETADO_CON_PENDIENTES
      : EstadoLoteCorte.COMPLETADO;
    this.props.ejecucionTerminadaEn = new Date(fecha);
    this.props.actualizadoEn = new Date(fecha);
  }

  get facturacionZonaId(): number {
    return this.props.facturacionZonaId;
  }

  get fechaOperativa(): string {
    return this.props.fechaOperativa;
  }

  get actualizadoEn(): Date {
    return new Date(this.props.actualizadoEn);
  }

  private asegurar(estados: EstadoLoteCorte[], mensaje: string): void {
    if (!estados.includes(this.props.estado)) {
      throw new CobranzaLoteEstadoInvalidoError(mensaje);
    }
  }

  get id(): number | null {
    return this.props.id;
  }

  get estado(): EstadoLoteCorte {
    return this.props.estado;
  }

  get modo(): ModoLoteCorte {
    return this.props.modo;
  }

  toPrimitives(): LoteCorteProps {
    const copia = (f: Date | null) => f && new Date(f);
    return {
      ...this.props,
      aprobadoEn: copia(this.props.aprobadoEn),
      ejecucionIniciadaEn: copia(this.props.ejecucionIniciadaEn),
      ejecucionTerminadaEn: copia(this.props.ejecucionTerminadaEn),
      canceladoEn: copia(this.props.canceladoEn),
      creadoEn: new Date(this.props.creadoEn),
      actualizadoEn: new Date(this.props.actualizadoEn),
    };
  }
}
