import {
  EjecutarOperacionPppoeResult,
  PppoeProvisionamientoPort,
  ReintentarOperacionPppoeInput,
  SuspenderServicioPppoeInput,
} from 'src/modules/pppoe-automatizacion/public/pppoe-provisionamiento.port';
import { EstadoCuentaPppoe } from 'src/modules/pppoe-cliente-cuenta/public/pppoe-cliente-cuenta.types';
import {
  EstadoOperacionPppoe,
  TipoOperacionPppoe,
} from 'src/modules/pppoe-operacion/public/pppoe-operacion.types';
import { CarteraMoraFake } from './cartera-mora.fake';

/**
 * Motor PPPoE falso: nunca toca un router. Como el real, repetir la clave
 * devuelve la misma operación y un fallo deja la cuenta en error.
 */
export class PppoeProvisionamientoFake implements PppoeProvisionamientoPort {
  suspensiones: SuspenderServicioPppoeInput[] = [];
  reintentos: ReintentarOperacionPppoeInput[] = [];
  /** Cuenta PPPoE → código de error que devolverá. */
  fallos = new Map<number, string>();
  private porClave = new Map<string, EjecutarOperacionPppoeResult>();
  private cuentaDeOperacion = new Map<number, number>();

  constructor(private readonly cartera: CarteraMoraFake) {}

  async suspenderServicio(
    input: SuspenderServicioPppoeInput,
  ): Promise<EjecutarOperacionPppoeResult> {
    this.suspensiones.push(input);
    return this.operar(input.claveIdempotencia, input.cuentaPppoeId);
  }

  async reintentarOperacion(
    input: ReintentarOperacionPppoeInput,
  ): Promise<EjecutarOperacionPppoeResult> {
    this.reintentos.push(input);
    return this.operar(
      input.claveIdempotencia,
      this.cuentaDeOperacion.get(input.operacionId)!,
    );
  }

  private operar(
    clave: string,
    cuentaPppoeId: number,
  ): EjecutarOperacionPppoeResult {
    const previa = this.porClave.get(clave);
    if (previa) return previa;

    const operacionId = this.porClave.size + 1;
    this.cuentaDeOperacion.set(operacionId, cuentaPppoeId);
    const error = this.fallos.get(cuentaPppoeId) ?? null;
    for (const accesos of this.cartera.accesos.values()) {
      for (const a of accesos) {
        if (a.cuentaPppoeId !== cuentaPppoeId) continue;
        a.cuentaActiva = false;
        a.cuentaEnError = error !== null;
        a.cuentaSuspendida = error === null;
        a.accesoActivo = error !== null;
      }
    }
    const resultado: EjecutarOperacionPppoeResult = {
      operacionId,
      cuentaPppoeId,
      tipo: TipoOperacionPppoe.SUSPENDER_SERVICIO,
      estadoOperacion: error
        ? EstadoOperacionPppoe.FALLIDA
        : EstadoOperacionPppoe.EXITOSA,
      estadoCuenta: error
        ? EstadoCuentaPppoe.ERROR
        : EstadoCuentaPppoe.SUSPENDIDA,
      numeroIntento: 1,
      reintentable: error !== null,
      resultado: null,
      errorCodigo: error,
      errorMensaje: null,
    };
    this.porClave.set(clave, resultado);
    return resultado;
  }

  crearSecret = noDisponible;
  activarSecret = noDisponible;
  reactivarServicio = noDisponible;
  eliminarSecret = noDisponible;
  darDeBajaServicio = noDisponible;
}

function noDisponible(): Promise<EjecutarOperacionPppoeResult> {
  return Promise.reject(new Error('Cobranza solo suspende.'));
}
