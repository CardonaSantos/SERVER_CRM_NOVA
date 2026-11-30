import { Inject, Injectable, Logger } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import { ComunicacionEntity } from '../../domain/entities/comunicacion.entity';
import {
  EstadoComunicacion,
  MotivoComunicacion,
  TipoComunicacion,
} from '../../domain/enums/comunicacion.enum';
import {
  MensajeriaProveedorNoDisponibleError,
  MensajeriaProveedorRechazoError,
} from '../../domain/errors/mensajeria-cliente.errors';
import {
  IDIOMA_AVISOS,
  limiteAbandonoEnvio,
  respetaPreferenciaRecordatorios,
  telefonosDeEnvio,
} from '../../domain/policies/comunicacion.policy';
import {
  COMUNICACION_REPOSITORY,
  ComunicacionRepositoryPort,
} from '../../domain/ports/comunicacion-repository.port';
import {
  DESTINATARIO_QUERY,
  DestinatarioQueryPort,
} from '../../domain/ports/destinatario-query.port';
import {
  MENSAJERIA_CONFIG,
  MensajeriaConfig,
} from '../ports/mensajeria-config.port';
import {
  PROVEEDOR_MENSAJES,
  ProveedorMensajesPort,
} from '../ports/proveedor-mensajes.port';

export type DespacharComunicacionesInput = {
  /**
   * Se consulta antes de tomar cada comunicación: false para parar (fuera de
   * la ventana de 10:00 a 18:00 o se perdió el candado de la etapa).
   */
  continuar: () => boolean;
  /**
   * Solo esa comunicación, aunque esté programada para más tarde: lo que
   * hace una persona a mano sale en el momento (C19). No revisa abandonadas.
   */
  comunicacionId?: number;
};

export type DespacharComunicacionesResult = {
  /** El envío automático está apagado: no se tocó nada. */
  apagado: boolean;
  enviadas: number;
  /** Fallaron y volvieron a la cola con espera. */
  reintentos: number;
  fallidas: number;
  omitidas: number;
  noEntregables: number;
  sinConfirmar: number;
  /** Quedaron `ENVIANDO` de un despacho que murió: pasan a sin confirmar. */
  abandonadas: number;
  /** WhatsApp no estaba disponible y se paró el despacho. */
  proveedorNoDisponible: boolean;
  /** Las que terminaron sin salir por un error (solo ids y códigos). */
  errores: Array<{ comunicacionId: number; codigo: string }>;
};

type ResultadoEnvio = {
  aceptados: Array<string | null>;
  destinosIntentados: string[];
  sinConfirmar: boolean;
  noDisponible: boolean;
};

/**
 * Envía, una por una, las comunicaciones vencidas de la cola (guía de
 * cobranza §5.7). Cada una se marca `ENVIANDO` antes de llamar a WhatsApp, así
 * nunca sale dos veces; si el proceso muere a la mitad, queda sin confirmar.
 */
@Injectable()
export class DespacharComunicacionesUseCase {
  private readonly logger = new Logger(DespacharComunicacionesUseCase.name);

  constructor(
    @Inject(COMUNICACION_REPOSITORY)
    private readonly comunicaciones: ComunicacionRepositoryPort,
    @Inject(DESTINATARIO_QUERY)
    private readonly destinatarios: DestinatarioQueryPort,
    @Inject(PROVEEDOR_MENSAJES)
    private readonly proveedor: ProveedorMensajesPort,
    @Inject(MENSAJERIA_CONFIG) private readonly config: MensajeriaConfig,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  async execute(
    input: DespacharComunicacionesInput,
  ): Promise<DespacharComunicacionesResult> {
    const resultado: DespacharComunicacionesResult = {
      apagado: !this.config.envioAutomaticoActivo,
      enviadas: 0,
      reintentos: 0,
      fallidas: 0,
      omitidas: 0,
      noEntregables: 0,
      sinConfirmar: 0,
      abandonadas: 0,
      proveedorNoDisponible: false,
      errores: [],
    };
    if (resultado.apagado) return resultado;

    if (input.comunicacionId !== undefined) {
      const comunicacion = await this.comunicaciones.tomarPorId(
        input.comunicacionId,
        this.reloj.ahora(),
      );
      if (comunicacion) {
        resultado.proveedorNoDisponible = await this.procesar(comunicacion);
        this.contar(comunicacion, resultado);
      }
      return resultado;
    }

    const ahora = this.reloj.ahora();
    const abandonadas = await this.comunicaciones.marcarAbandonadas(
      limiteAbandonoEnvio(ahora),
      ahora,
    );
    resultado.abandonadas = abandonadas.length;
    for (const id of abandonadas) {
      resultado.errores.push({
        comunicacionId: id,
        codigo: MotivoComunicacion.ENVIO_SIN_CONFIRMAR,
      });
    }

    while (input.continuar()) {
      const comunicacion = await this.comunicaciones.tomarSiguiente(
        this.reloj.ahora(),
      );
      if (!comunicacion) break;

      const noDisponible = await this.procesar(comunicacion);
      this.contar(comunicacion, resultado);
      if (noDisponible) {
        resultado.proveedorNoDisponible = true;
        this.logger.warn('WhatsApp no disponible: se detiene el despacho.');
        break;
      }
    }
    return resultado;
  }

  /** Decide y guarda cómo termina. true si WhatsApp no estaba disponible. */
  private async procesar(comunicacion: ComunicacionEntity): Promise<boolean> {
    let noDisponible = false;
    const [cliente] = await this.destinatarios.findByIds([
      comunicacion.clienteId,
    ]);
    const ahora = () => this.reloj.ahora();
    const telefonos = telefonosDeEnvio(cliente?.telefono ?? null);

    if (!cliente || cliente.eliminado) {
      comunicacion.omitir(MotivoComunicacion.CLIENTE_ELIMINADO, ahora());
    } else if (
      respetaPreferenciaRecordatorios(comunicacion.tipo) &&
      !cliente.enviarRecordatorio
    ) {
      comunicacion.omitir(
        MotivoComunicacion.CLIENTE_SIN_RECORDATORIOS,
        ahora(),
      );
    } else if (!cliente.whatsappActivo || telefonos.length === 0) {
      const motivo = cliente.whatsappActivo
        ? MotivoComunicacion.SIN_TELEFONO_VALIDO
        : MotivoComunicacion.WHATSAPP_DESACTIVADO;
      if (comunicacion.tipo === TipoComunicacion.AVISO_MORA) {
        comunicacion.marcarNoEntregable(motivo, ahora());
      } else {
        comunicacion.omitir(motivo, ahora());
      }
    } else if (!comunicacion.plantilla) {
      comunicacion.fallarSinReintento(
        MotivoComunicacion.PLANTILLA_NO_CONFIGURADA,
        ahora(),
      );
    } else {
      const envio = await this.enviar(comunicacion, telefonos);
      noDisponible = envio.noDisponible;
      const intento = {
        destinos: envio.destinosIntentados,
        mensajeIds: envio.aceptados,
      };
      if (envio.aceptados.length > 0) {
        comunicacion.registrarEnvio(intento, ahora());
      } else if (envio.sinConfirmar) {
        comunicacion.registrarSinConfirmar(intento, ahora());
      } else {
        const codigo = noDisponible
          ? new MensajeriaProveedorNoDisponibleError().codigo
          : new MensajeriaProveedorRechazoError().codigo;
        comunicacion.registrarFallo(intento, codigo, ahora());
      }
    }

    const guardada = await this.comunicaciones.guardarResultado(comunicacion);
    if (!guardada) {
      this.logger.warn(
        `Comunicación ${comunicacion.id} ya no estaba enviándose al guardar.`,
      );
    }
    return noDisponible;
  }

  private async enviar(
    comunicacion: ComunicacionEntity,
    telefonos: string[],
  ): Promise<ResultadoEnvio> {
    const r: ResultadoEnvio = {
      aceptados: [],
      destinosIntentados: [],
      sinConfirmar: false,
      noDisponible: false,
    };
    for (const telefono of telefonos) {
      try {
        const { mensajeId } = await this.proveedor.enviar({
          telefono,
          plantilla: comunicacion.plantilla!,
          idioma: IDIOMA_AVISOS,
          variables: comunicacion.variables,
        });
        r.destinosIntentados.push(telefono);
        r.aceptados.push(mensajeId);
      } catch (error) {
        if (error instanceof MensajeriaProveedorNoDisponibleError) {
          // Es seguro que no salió: no cuenta como destino intentado.
          r.noDisponible = true;
          break;
        }
        r.destinosIntentados.push(telefono);
        // Un rechazo no salió; cualquier otra cosa puede haber salido.
        if (!(error instanceof MensajeriaProveedorRechazoError)) {
          r.sinConfirmar = true;
        }
      }
    }
    return r;
  }

  private contar(
    comunicacion: ComunicacionEntity,
    r: DespacharComunicacionesResult,
  ): void {
    const id = comunicacion.id!;
    switch (comunicacion.estado) {
      case EstadoComunicacion.ENVIADA:
        r.enviadas += 1;
        return;
      case EstadoComunicacion.PENDIENTE:
        r.reintentos += 1;
        return;
      case EstadoComunicacion.OMITIDA:
        r.omitidas += 1;
        return;
      case EstadoComunicacion.NO_ENTREGABLE:
        r.noEntregables += 1;
        return;
      case EstadoComunicacion.FALLIDA:
        r.fallidas += 1;
        r.errores.push({
          comunicacionId: id,
          codigo: comunicacion.motivoEstado ?? 'COMUNICACION_FALLIDA',
        });
        return;
      case EstadoComunicacion.SIN_CONFIRMAR:
        r.sinConfirmar += 1;
        r.errores.push({
          comunicacionId: id,
          codigo: MotivoComunicacion.ENVIO_SIN_CONFIRMAR,
        });
        return;
      case EstadoComunicacion.ENVIANDO:
        return;
    }
  }
}
