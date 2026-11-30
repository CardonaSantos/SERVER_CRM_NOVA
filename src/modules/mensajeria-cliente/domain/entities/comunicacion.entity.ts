import {
  EstadoComunicacion,
  MotivoComunicacion,
  TipoComunicacion,
} from '../enums/comunicacion.enum';
import {
  ComunicacionEstadoInvalidoError,
  ComunicacionInvalidaError,
} from '../errors/mensajeria-cliente.errors';
import { siguienteIntento } from '../policies/comunicacion.policy';
import {
  ComunicacionProps,
  EncolarComunicacionProps,
  IntentoEnvio,
} from '../props/comunicacion.props';

const CLAVE_MAXIMA = 150;
const PLANTILLA_MAXIMA = 512;
const VARIABLES_MAXIMAS = 20;
const VARIABLE_MAXIMA = 1000;
const REFERENCIA_CLAVE = /^[A-Za-z0-9:_-]+$/;

/**
 * Un mensaje automático a un cliente, registrado antes de enviarse (estándar
 * §5.6). La cola lo toma (`ENVIANDO`) y aquí se decide cómo termina.
 */
export class ComunicacionEntity {
  private constructor(private props: ComunicacionProps) {}

  static encolar(
    input: EncolarComunicacionProps,
    ahora: Date,
  ): ComunicacionEntity {
    const plantilla = input.plantilla?.trim() || null;
    const props: ComunicacionProps = {
      id: null,
      claveIdempotencia: input.claveIdempotencia.trim(),
      clienteId: input.clienteId,
      tipo: input.tipo,
      plantilla,
      variables: [...input.variables],
      destinos: [],
      estado: EstadoComunicacion.PENDIENTE,
      motivoEstado: null,
      intentos: 0,
      programadaPara: input.programadaPara ?? ahora,
      primerIntentoEn: null,
      enviadaEn: null,
      proveedorMensajeIds: [],
      errorCodigo: null,
      facturaInternetId: input.facturaInternetId ?? null,
      casoMoraId: input.casoMoraId ?? null,
      renglonCorteId: input.renglonCorteId ?? null,
      creadoEn: ahora,
      actualizadoEn: ahora,
    };
    ComunicacionEntity.validarNueva(props);
    ComunicacionEntity.assertConsistencia(props);
    return new ComunicacionEntity(props);
  }

  static hydrate(props: ComunicacionProps): ComunicacionEntity {
    ComunicacionEntity.assertConsistencia(props);
    return new ComunicacionEntity({
      ...props,
      variables: [...props.variables],
      destinos: [...props.destinos],
      proveedorMensajeIds: [...props.proveedorMensajeIds],
    });
  }

  /** No se envía por una regla del cliente (eliminado, sin recordatorios, sin destino). */
  omitir(motivo: MotivoComunicacion, ahora: Date): void {
    this.terminar(EstadoComunicacion.OMITIDA, motivo, ahora);
  }

  /** Aviso de mora sin forma de entregarse: la gracia corre igual (C5). */
  marcarNoEntregable(motivo: MotivoComunicacion, ahora: Date): void {
    if (this.props.tipo !== TipoComunicacion.AVISO_MORA) {
      throw new ComunicacionInvalidaError(
        'Solo un aviso de mora queda como no entregable.',
      );
    }
    this.terminar(EstadoComunicacion.NO_ENTREGABLE, motivo, ahora);
  }

  /** No se puede enviar ni se reintentará (p. ej. sin plantilla). */
  fallarSinReintento(motivo: MotivoComunicacion, ahora: Date): void {
    this.terminar(EstadoComunicacion.FALLIDA, motivo, ahora);
  }

  /** El proveedor aceptó al menos un número. */
  registrarEnvio(intento: IntentoEnvio, ahora: Date): void {
    this.anotarIntento(intento, ahora);
    this.props.estado = EstadoComunicacion.ENVIADA;
    this.props.motivoEstado = null;
    this.props.errorCodigo = null;
    this.props.enviadaEn = ahora;
  }

  /** No se sabe si llegó: no se reenvía. */
  registrarSinConfirmar(intento: IntentoEnvio, ahora: Date): void {
    this.anotarIntento(intento, ahora);
    this.props.estado = EstadoComunicacion.SIN_CONFIRMAR;
    this.props.motivoEstado = MotivoComunicacion.ENVIO_SIN_CONFIRMAR;
  }

  /**
   * Ningún número la recibió y es seguro que no salió. Vuelve a la cola con
   * espera o, sin reintentos, termina `FALLIDA` (`NO_ENTREGABLE` si es aviso
   * de mora).
   */
  registrarFallo(
    intento: IntentoEnvio,
    errorCodigo: string,
    ahora: Date,
  ): EstadoComunicacion {
    this.anotarIntento(intento, ahora);
    this.props.errorCodigo = errorCodigo;

    const siguiente = siguienteIntento({
      tipo: this.props.tipo,
      intentos: this.props.intentos,
      primerIntentoEn: this.props.primerIntentoEn!,
      ahora,
    });
    if (siguiente) {
      this.props.estado = EstadoComunicacion.PENDIENTE;
      this.props.programadaPara = siguiente;
    } else if (this.props.tipo === TipoComunicacion.AVISO_MORA) {
      this.props.estado = EstadoComunicacion.NO_ENTREGABLE;
      this.props.motivoEstado = MotivoComunicacion.SIN_ENTREGA_EN_24_HORAS;
    } else {
      this.props.estado = EstadoComunicacion.FALLIDA;
      this.props.motivoEstado = MotivoComunicacion.REINTENTOS_AGOTADOS;
    }
    return this.props.estado;
  }

  get id(): number | null {
    return this.props.id;
  }

  get clienteId(): number {
    return this.props.clienteId;
  }

  get tipo(): TipoComunicacion {
    return this.props.tipo;
  }

  get plantilla(): string | null {
    return this.props.plantilla;
  }

  get variables(): string[] {
    return [...this.props.variables];
  }

  get estado(): EstadoComunicacion {
    return this.props.estado;
  }

  get motivoEstado(): MotivoComunicacion | null {
    return this.props.motivoEstado;
  }

  get errorCodigo(): string | null {
    return this.props.errorCodigo;
  }

  toPrimitives(): ComunicacionProps {
    return {
      ...this.props,
      variables: [...this.props.variables],
      destinos: [...this.props.destinos],
      proveedorMensajeIds: [...this.props.proveedorMensajeIds],
    };
  }

  private terminar(
    estado: EstadoComunicacion,
    motivo: MotivoComunicacion,
    ahora: Date,
  ): void {
    this.exigirEnviando();
    this.props.primerIntentoEn ??= ahora;
    this.props.estado = estado;
    this.props.motivoEstado = motivo;
    this.props.actualizadoEn = ahora;
  }

  private anotarIntento(intento: IntentoEnvio, ahora: Date): void {
    this.exigirEnviando();
    this.props.primerIntentoEn ??= ahora;
    this.props.intentos += 1;
    this.props.destinos = [...intento.destinos];
    this.props.proveedorMensajeIds = intento.mensajeIds.filter(
      (id): id is string => !!id,
    );
    this.props.actualizadoEn = ahora;
  }

  private exigirEnviando(): void {
    if (this.props.estado !== EstadoComunicacion.ENVIANDO) {
      throw new ComunicacionEstadoInvalidoError();
    }
  }

  private static validarNueva(p: ComunicacionProps): void {
    const clave = p.claveIdempotencia;
    const prefijo = `${p.tipo}:`;
    if (
      !clave.startsWith(prefijo) ||
      clave.length === prefijo.length ||
      clave.length > CLAVE_MAXIMA ||
      !REFERENCIA_CLAVE.test(clave.slice(prefijo.length))
    ) {
      throw new ComunicacionInvalidaError(
        'La clave debe empezar con el tipo de comunicación y una referencia: AVISO_MORA:caso-120.',
      );
    }
    if (p.plantilla && p.plantilla.length > PLANTILLA_MAXIMA) {
      throw new ComunicacionInvalidaError(
        'El nombre de la plantilla es muy largo.',
      );
    }
    if (
      p.variables.length > VARIABLES_MAXIMAS ||
      p.variables.some((v) => v.length > VARIABLE_MAXIMA)
    ) {
      throw new ComunicacionInvalidaError(
        'La comunicación lleva demasiadas variables o alguna es muy larga.',
      );
    }
    for (const id of [p.facturaInternetId, p.casoMoraId, p.renglonCorteId]) {
      if (id !== null && !esIdValido(id)) {
        throw new ComunicacionInvalidaError('Alguna referencia no es válida.');
      }
    }
  }

  private static assertConsistencia(p: ComunicacionProps): void {
    if (!p.claveIdempotencia) {
      throw new ComunicacionInvalidaError('La comunicación no tiene clave.');
    }
    if (!esIdValido(p.clienteId)) {
      throw new ComunicacionInvalidaError('El cliente no es válido.');
    }
    if (!Object.values(TipoComunicacion).includes(p.tipo)) {
      throw new ComunicacionInvalidaError('El tipo de comunicación no existe.');
    }
    if (
      !Array.isArray(p.variables) ||
      p.variables.some((v) => typeof v !== 'string')
    ) {
      throw new ComunicacionInvalidaError('Las variables deben ser textos.');
    }
    if (!Number.isInteger(p.intentos) || p.intentos < 0) {
      throw new ComunicacionInvalidaError('Los intentos no son válidos.');
    }
    if (Number.isNaN(p.programadaPara.getTime())) {
      throw new ComunicacionInvalidaError('La fecha programada no es válida.');
    }
    if (p.estado === EstadoComunicacion.ENVIADA && !p.enviadaEn) {
      throw new ComunicacionInvalidaError(
        'Una comunicación enviada lleva su fecha.',
      );
    }
  }
}

function esIdValido(id: number): boolean {
  return Number.isInteger(id) && id > 0;
}
