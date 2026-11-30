import { Inject, Injectable, Logger } from '@nestjs/common';
import { DomainError } from 'src/common/hexagonal/domain-error';
import {
  FACTURACION,
  FacturacionFacadePort,
  FacturaDelCiclo,
  ResultadoEmisionCiclo,
} from 'src/modules/facturacion/public/facturacion.facade.port';
import {
  MENSAJERIA_CLIENTE,
  MensajeriaClienteFacadePort,
} from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.facade.port';
import { TipoComunicacion } from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';
import { CicloFacturacionZonaReadModel } from 'src/modules/zona-facturacion/public/zona-facturacion.types';
import {
  CARTERA_CICLO_QUERY,
  CarteraCicloQueryPort,
} from '../../domain/ports/cartera-ciclo-query.port';
import {
  claveAvisoFactura,
  codigoDeError,
  variablesAvisoFactura,
} from '../../domain/policies/aviso-factura.policy';
import { ClienteDelCiclo } from '../../domain/read-models/cartera-ciclo.read-model';
import {
  CICLO_FACTURACION_CONFIG,
  CicloFacturacionConfig,
} from '../ports/ciclo-facturacion-config.port';

export type GenerarFacturasZonaInput = {
  zona: CicloFacturacionZonaReadModel;
  /** `YYYYMM` que factura esta generación. */
  periodo: string;
  /** Solo el día de generación se encola el aviso (no sale tarde, C23). */
  avisar: boolean;
  /** false para parar cuanto antes (se perdió el candado o la ventana). */
  continuar: () => boolean;
};

export type ErrorCiclo = { referencia: string; codigo: string };

export type GenerarFacturasZonaResult = {
  clientes: number;
  emitidas: number;
  yaEmitidas: number;
  pagadasPorAdelantado: number;
  noFacturables: number;
  avisosEncolados: number;
  sinPlantilla: boolean;
  errores: ErrorCiclo[];
  interrumpida: boolean;
};

/**
 * Factura del periodo a cada cliente facturable de la zona, por la fachada
 * de facturación, y su aviso de generación en la cola de comunicaciones. Se
 * puede repetir: una factura por cliente y periodo, un aviso por factura.
 * Avisa por facturas que todavía se deben, nuevas o ya emitidas, si la zona y
 * el cliente aceptan avisos (como antes).
 */
@Injectable()
export class GenerarFacturasZonaUseCase {
  private readonly logger = new Logger(GenerarFacturasZonaUseCase.name);

  constructor(
    @Inject(CARTERA_CICLO_QUERY)
    private readonly cartera: CarteraCicloQueryPort,
    @Inject(FACTURACION) private readonly facturacion: FacturacionFacadePort,
    @Inject(MENSAJERIA_CLIENTE)
    private readonly mensajeria: MensajeriaClienteFacadePort,
    @Inject(CICLO_FACTURACION_CONFIG)
    private readonly config: CicloFacturacionConfig,
  ) {}

  async execute(
    input: GenerarFacturasZonaInput,
  ): Promise<GenerarFacturasZonaResult> {
    const resultado: GenerarFacturasZonaResult = {
      clientes: 0,
      emitidas: 0,
      yaEmitidas: 0,
      pagadasPorAdelantado: 0,
      noFacturables: 0,
      avisosEncolados: 0,
      sinPlantilla: false,
      errores: [],
      interrumpida: false,
    };
    const zonaAvisa =
      input.avisar &&
      input.zona.enviarRecordatorio &&
      input.zona.enviarAvisoGeneracion;
    const plantilla = this.config.plantillaAvisoGeneracion;
    if (zonaAvisa && !plantilla) {
      resultado.sinPlantilla = true;
      this.logger.warn(
        `Sin GENERACION_FACTURA_PLANTILLA: la zona ${input.zona.zonaId} no avisa la generación.`,
      );
    }
    const empresa =
      zonaAvisa && plantilla ? await this.cartera.nombreEmpresa() : null;

    for (const cliente of await this.cartera.clientesFacturables(
      input.zona.zonaId,
    )) {
      if (!input.continuar()) {
        resultado.interrumpida = true;
        break;
      }
      resultado.clientes++;
      try {
        const { resultado: emision, factura } =
          await this.facturacion.emitirFacturaCiclo({
            clienteId: cliente.clienteId,
            zonaId: input.zona.zonaId,
            periodo: input.periodo,
          });
        this.contar(resultado, emision);

        if (
          zonaAvisa &&
          plantilla &&
          cliente.enviarRecordatorio &&
          factura?.seDebe
        ) {
          const encolada = await this.encolarAviso(
            cliente,
            factura,
            plantilla,
            empresa,
            input.periodo,
          );
          if (encolada) resultado.avisosEncolados++;
        }
      } catch (error) {
        resultado.errores.push({
          referencia: `cliente-${cliente.clienteId}`,
          codigo: codigoDeError(error),
        });
        if (!(error instanceof DomainError)) {
          this.logger.error(
            `Cliente sin facturar: cliente-${cliente.clienteId}`,
            error,
          );
        }
      }
    }
    return resultado;
  }

  private contar(
    resultado: GenerarFacturasZonaResult,
    emision: ResultadoEmisionCiclo,
  ): void {
    if (emision === 'EMITIDA') resultado.emitidas++;
    else if (emision === 'YA_EMITIDA') resultado.yaEmitidas++;
    else if (emision === 'PAGADA_POR_ADELANTADO')
      resultado.pagadasPorAdelantado++;
    else resultado.noFacturables++;
  }

  private async encolarAviso(
    cliente: ClienteDelCiclo,
    factura: FacturaDelCiclo,
    plantilla: string,
    empresa: string | null,
    periodo: string,
  ): Promise<boolean> {
    const { creada } = await this.mensajeria.encolarComunicacion({
      claveIdempotencia: claveAvisoFactura(
        TipoComunicacion.FACTURA_GENERADA,
        factura.facturaId,
      ),
      clienteId: cliente.clienteId,
      tipo: TipoComunicacion.FACTURA_GENERADA,
      plantilla,
      variables: variablesAvisoFactura({
        nombre: cliente.nombre,
        apellidos: cliente.apellidos,
        empresa,
        fechaPagoEsperada: factura.fechaPagoEsperada,
        periodo,
      }),
      facturaInternetId: factura.facturaId,
    });
    return creada;
  }
}
