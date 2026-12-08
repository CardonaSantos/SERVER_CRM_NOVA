import type {
  MatrizPagosCelda,
  MatrizPagosClienteInfo,
  MatrizPagosClienteRow,
  MatrizPagosEstadoMes,
  MatrizPagosFacturaRow,
  MatrizPagosMesRow,
  MatrizPagosReporteData,
  MatrizPagosReporteMetadata,
  MatrizPagosReporteResumen,
} from '../../../domain/read-models/matriz-pagos-reporte/matriz-pagos-reporte-data';

import { FacturacionReporteMoneyHelper as Money } from '../facturacion-reporte/facturacion-reporte-money.helper';

export interface MatrizPagosBuilderInput {
  metadata: MatrizPagosReporteMetadata;

  fechaCorte: Date;

  facturas: MatrizPagosFacturaRow[];

  clientes: MatrizPagosClienteInfo[];
}

const CELDA_VACIA: MatrizPagosCelda = {
  estado: 'SIN_FACTURA',
  facturado: 0,
  cobrado: 0,
  pendiente: 0,
};

/** Fracción 0–1: el formato de porcentaje de Excel la multiplica por 100. */
const fraccion = (parte: number, total: number): number =>
  total > 0 ? parte / total : 0;

export class MatrizPagosReporteDataBuilder {
  /** Estado de un mes con las facturas que le tocan al cliente (normalmente una). */
  static celdaDe(
    facturas: MatrizPagosFacturaRow[],
    fechaCorte: Date,
  ): MatrizPagosCelda {
    if (facturas.length === 0) return CELDA_VACIA;

    const facturado = Money.sum(facturas.map((f) => f.montoFactura));

    const cobrado = Money.sum(facturas.map((f) => f.cobrado));

    const pendiente = Money.sum(facturas.map((f) => f.saldoPendiente));

    let estado: MatrizPagosEstadoMes;

    if (pendiente <= 0) {
      estado = 'PAGADA';
    } else if (cobrado > 0) {
      estado = 'PARCIAL';
    } else if (
      facturas.some(
        (f) =>
          f.saldoPendiente > 0 &&
          f.fechaPagoEsperada !== null &&
          f.fechaPagoEsperada < fechaCorte,
      )
    ) {
      estado = 'VENCIDA';
    } else {
      estado = 'PENDIENTE';
    }

    return { estado, facturado, cobrado, pendiente };
  }

  static build(input: MatrizPagosBuilderInput): MatrizPagosReporteData {
    const { metadata } = input;

    const infoPorCliente = new Map(
      input.clientes.map((cliente) => [cliente.clienteId, cliente]),
    );

    // cliente → periodo → facturas
    const porCliente = new Map<number, Map<string, MatrizPagosFacturaRow[]>>();

    for (const factura of input.facturas) {
      const meses = porCliente.get(factura.clienteId) ?? new Map();

      const lista = meses.get(factura.periodo) ?? [];

      lista.push(factura);

      meses.set(factura.periodo, lista);

      porCliente.set(factura.clienteId, meses);
    }

    const clientes: MatrizPagosClienteRow[] = [];

    for (const [clienteId, meses] of porCliente) {
      const cliente = infoPorCliente.get(clienteId);

      if (!cliente) continue;

      const celdas = metadata.periodos.map((periodo) =>
        this.celdaDe(meses.get(periodo) ?? [], input.fechaCorte),
      );

      const fila: MatrizPagosClienteRow = {
        cliente,

        celdas,

        totalFacturado: Money.sum(celdas.map((c) => c.facturado)),

        totalCobrado: Money.sum(celdas.map((c) => c.cobrado)),

        totalPendiente: Money.sum(celdas.map((c) => c.pendiente)),

        mesesPagados: celdas.filter((c) => c.estado === 'PAGADA').length,

        mesesConDeuda: celdas.filter((c) => c.pendiente > 0).length,
      };

      if (!metadata.soloConDeuda || fila.totalPendiente > 0) {
        clientes.push(fila);
      }
    }

    clientes.sort((a, b) =>
      a.cliente.nombre.localeCompare(b.cliente.nombre, 'es'),
    );

    return {
      metadata,

      resumen: this.buildResumen(clientes),

      porMes: this.buildPorMes(clientes, metadata.periodos),

      clientes,
    };
  }

  private static buildResumen(
    clientes: MatrizPagosClienteRow[],
  ): MatrizPagosReporteResumen {
    const facturado = Money.sum(clientes.map((c) => c.totalFacturado));

    const cobrado = Money.sum(clientes.map((c) => c.totalCobrado));

    const conDeuda = clientes.filter((c) => c.totalPendiente > 0).length;

    return {
      clientes: clientes.length,

      clientesConDeuda: conDeuda,

      clientesAlDia: clientes.length - conDeuda,

      facturado,

      cobrado,

      pendiente: Money.sum(clientes.map((c) => c.totalPendiente)),

      porcentajeCobrado: fraccion(cobrado, facturado),
    };
  }

  private static buildPorMes(
    clientes: MatrizPagosClienteRow[],
    periodos: string[],
  ): MatrizPagosMesRow[] {
    return periodos.map((periodo, indice) => {
      const celdas = clientes
        .map((c) => c.celdas[indice])
        .filter((c) => c.estado !== 'SIN_FACTURA');

      const cuenta = (estado: MatrizPagosEstadoMes): number =>
        celdas.filter((c) => c.estado === estado).length;

      const facturado = Money.sum(celdas.map((c) => c.facturado));

      const cobrado = Money.sum(celdas.map((c) => c.cobrado));

      return {
        periodo,

        clientes: celdas.length,

        pagadas: cuenta('PAGADA'),

        parciales: cuenta('PARCIAL'),

        pendientes: cuenta('PENDIENTE'),

        vencidas: cuenta('VENCIDA'),

        facturado,

        cobrado,

        pendiente: Money.sum(celdas.map((c) => c.pendiente)),

        porcentajeCobrado: fraccion(cobrado, facturado),
      };
    });
  }
}
