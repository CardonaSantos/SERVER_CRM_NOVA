import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import { FacturaEntity } from '../../domain/entities/factura.entity';
import {
  ClienteNoFacturableError,
  FacturaInvalidaError,
} from '../../domain/errors/facturacion.errors';
import {
  detalleDelMes,
  fechasDelMes,
  MesFacturado,
} from '../../domain/policies/calendario-factura.policy';
import {
  asegurarFacturable,
  ClienteListoParaFacturar,
} from '../../domain/policies/cliente-facturable.policy';
import {
  CLIENTE_FACTURABLE_QUERY,
  ClienteFacturableQueryPort,
} from '../../domain/ports/cliente-facturable-query.port';
import {
  FACTURA_REPOSITORY,
  FacturaRepositoryPort,
} from '../../domain/ports/factura-repository.port';
import { CobranzaDelClienteService } from '../services/cobranza-del-cliente.service';

export type EmitirFacturaCicloInput = {
  clienteId: number;
  /** Zona cuyo ciclo se está generando. */
  zonaId: number;
  /** `YYYYMM`. */
  periodo: string;
};

export type ResultadoEmisionCiclo =
  | 'EMITIDA'
  /** El cliente ya tiene la factura de ese periodo, en cualquier zona. */
  | 'YA_EMITIDA'
  /** Tiene pagada una factura de un periodo posterior. */
  | 'PAGADA_POR_ADELANTADO'
  /** Eliminado, desinstalado, no activo, sin plan o ya en otra zona. */
  | 'NO_FACTURABLE';

export type FacturaDelCiclo = {
  facturaId: number;
  /** true si todavía se debe (pendiente, parcial o vencida). */
  seDebe: boolean;
  fechaPagoEsperada: Date | null;
};

export type EmitirFacturaCicloResult = {
  resultado: ResultadoEmisionCiclo;
  /** La factura del periodo, nueva o la que ya existía. */
  factura: FacturaDelCiclo | null;
};

/**
 * Factura del mes que genera la jornada para un cliente de la zona
 * (`ciclo-facturacion`). Mismo cálculo de montos, fechas y detalle que la
 * generación anterior. Bloquea al cliente y recalcula su cobranza en la misma
 * unidad de trabajo; un cliente que ya no se puede facturar no es un error.
 */
@Injectable()
export class EmitirFacturaCicloUseCase {
  constructor(
    @Inject(CLIENTE_FACTURABLE_QUERY)
    private readonly clientes: ClienteFacturableQueryPort,
    @Inject(FACTURA_REPOSITORY)
    private readonly facturas: FacturaRepositoryPort,
    private readonly cobranza: CobranzaDelClienteService,
    @Inject(UNIDAD_DE_TRABAJO) private readonly unidad: UnidadDeTrabajoPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  async execute(
    input: EmitirFacturaCicloInput,
  ): Promise<EmitirFacturaCicloResult> {
    const mes = mesDelPeriodo(input.periodo);

    return this.unidad.ejecutar(async () => {
      await this.cobranza.bloquear(input.clienteId);

      const cliente = await this.facturable(input);
      if (!cliente) return { resultado: 'NO_FACTURABLE', factura: null };

      const existente = await this.facturas.delPeriodo(
        input.clienteId,
        input.periodo,
      );
      if (existente) {
        return { resultado: 'YA_EMITIDA', factura: resumir(existente) };
      }
      if (
        await this.facturas.tienePagadaPosterior(input.clienteId, input.periodo)
      ) {
        return { resultado: 'PAGADA_POR_ADELANTADO', factura: null };
      }

      const { periodo, fechaPagoEsperada } = fechasDelMes(
        mes,
        cliente.zona.diaPago,
      );
      const emitida = await this.facturas.create(
        FacturaEntity.emitir(
          {
            empresaId: cliente.empresaId,
            clienteId: input.clienteId,
            facturacionZonaId: cliente.zona.id,
            periodo,
            fechaPagoEsperada,
            montoPago: cliente.plan.precio,
            detalleFactura: detalleDelMes(mes, cliente.plan),
            nombreClienteFactura:
              `${cliente.nombre} ${cliente.apellidos ?? ''}`.trim(),
            creadorId: null,
          },
          this.reloj.ahora(),
        ),
      );
      await this.cobranza.recalcular(input.clienteId);

      return { resultado: 'EMITIDA', factura: resumir(emitida) };
    });
  }

  private async facturable(
    input: EmitirFacturaCicloInput,
  ): Promise<ClienteListoParaFacturar | null> {
    const encontrado = await this.clientes.findById(input.clienteId);
    if (!encontrado) return null;
    try {
      const cliente = asegurarFacturable(encontrado);
      return cliente.zona.id === input.zonaId ? cliente : null;
    } catch (error) {
      if (error instanceof ClienteNoFacturableError) return null;
      throw error;
    }
  }
}

function mesDelPeriodo(periodo: string): MesFacturado {
  const anio = Number(periodo.slice(0, 4));
  const mes = Number(periodo.slice(4, 6));
  if (!/^\d{6}$/.test(periodo) || mes < 1 || mes > 12) {
    throw new FacturaInvalidaError('El periodo no es válido.');
  }
  return { anio, mes };
}

function resumir(factura: FacturaEntity): FacturaDelCiclo {
  return {
    facturaId: factura.id!,
    seDebe: factura.seDebe,
    fechaPagoEsperada: factura.toPrimitives().fechaPagoEsperada,
  };
}
