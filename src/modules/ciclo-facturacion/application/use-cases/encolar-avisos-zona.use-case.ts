import { Inject, Injectable, Logger } from '@nestjs/common';
import { DomainError } from 'src/common/hexagonal/domain-error';
import {
  MENSAJERIA_CLIENTE,
  MensajeriaClienteFacadePort,
} from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.facade.port';
import { AvisoCiclo } from '../../domain/enums/aviso-ciclo.enum';
import {
  CARTERA_CICLO_QUERY,
  CarteraCicloQueryPort,
} from '../../domain/ports/cartera-ciclo-query.port';
import { tipoDeAviso } from '../../domain/policies/aviso-ciclo.policy';
import {
  claveAvisoFactura,
  codigoDeError,
  variablesAvisoFactura,
} from '../../domain/policies/aviso-factura.policy';
import {
  CICLO_FACTURACION_CONFIG,
  CicloFacturacionConfig,
} from '../ports/ciclo-facturacion-config.port';
import { ErrorCiclo } from './generar-facturas-zona.use-case';

export type EncolarAvisosZonaInput = {
  zonaId: number;
  aviso: AvisoCiclo;
  /** false para parar cuanto antes (se perdió el candado o la ventana). */
  continuar: () => boolean;
};

export type EncolarAvisosZonaResult = {
  /** Clientes con una factura pendiente que aceptan avisos. */
  facturas: number;
  encolados: number;
  /** Esa factura ya tenía este aviso (no se repite). */
  yaRegistrados: number;
  sinPlantilla: boolean;
  errores: ErrorCiclo[];
  interrumpida: boolean;
};

/**
 * Recordatorio 1, recordatorio 2 o aviso de día de pago de una zona: una
 * comunicación por cliente sobre su factura pendiente más reciente (58), con
 * las plantillas y variables de siempre. Se puede repetir: un aviso de cada
 * tipo por factura. Sin plantilla no se encola nada.
 */
@Injectable()
export class EncolarAvisosZonaUseCase {
  private readonly logger = new Logger(EncolarAvisosZonaUseCase.name);

  constructor(
    @Inject(CARTERA_CICLO_QUERY)
    private readonly cartera: CarteraCicloQueryPort,
    @Inject(MENSAJERIA_CLIENTE)
    private readonly mensajeria: MensajeriaClienteFacadePort,
    @Inject(CICLO_FACTURACION_CONFIG)
    private readonly config: CicloFacturacionConfig,
  ) {}

  async execute(
    input: EncolarAvisosZonaInput,
  ): Promise<EncolarAvisosZonaResult> {
    const resultado: EncolarAvisosZonaResult = {
      facturas: 0,
      encolados: 0,
      yaRegistrados: 0,
      sinPlantilla: false,
      errores: [],
      interrumpida: false,
    };
    const plantilla =
      input.aviso === AvisoCiclo.DIA_PAGO
        ? this.config.plantillaDiaPago
        : this.config.plantillaRecordatorio;
    if (!plantilla) {
      resultado.sinPlantilla = true;
      this.logger.warn(
        `Sin plantilla de ${input.aviso}: la zona ${input.zonaId} no avisa.`,
      );
      return resultado;
    }

    const tipo = tipoDeAviso(input.aviso);
    const empresa = await this.cartera.nombreEmpresa();
    for (const f of await this.cartera.facturasPorRecordar(input.zonaId)) {
      if (!input.continuar()) {
        resultado.interrumpida = true;
        break;
      }
      resultado.facturas++;
      try {
        const { creada } = await this.mensajeria.encolarComunicacion({
          claveIdempotencia: claveAvisoFactura(tipo, f.facturaId),
          clienteId: f.clienteId,
          tipo,
          plantilla,
          variables: variablesAvisoFactura({
            nombre: f.nombre,
            apellidos: f.apellidos,
            empresa,
            fechaPagoEsperada: f.fechaPagoEsperada,
            periodo: f.periodo,
          }),
          facturaInternetId: f.facturaId,
        });
        if (creada) resultado.encolados++;
        else resultado.yaRegistrados++;
      } catch (error) {
        resultado.errores.push({
          referencia: `factura-${f.facturaId}`,
          codigo: codigoDeError(error),
        });
        if (!(error instanceof DomainError)) {
          this.logger.error(`Aviso sin encolar: factura-${f.facturaId}`, error);
        }
      }
    }
    return resultado;
  }
}
