import { dayjs } from 'src/Utils/dayjs.config';

import { TZ } from 'src/Utils/tzgt';

import { FacturacionReporteMetodoPago } from '../../../domain/enums/facturacion-report/facturacion-reporte-metodo-pago.enum';

import type {
  CobranzaReporteCobradorRow,
  CobranzaReporteCuadreRow,
  CobranzaReporteData,
  CobranzaReporteMetadata,
  CobranzaReporteParticipacion,
  CobranzaReporteResumen,
} from '../../../domain/read-models/cobranza-reporte/cobranza-reporte-data';

import type { FacturaReporteRow } from '../../../domain/read-models/facturacion-reporte/factura-reporte-row';

import type { PagoReporteRow } from '../../../domain/read-models/facturacion-reporte/pago-reporte-row';

type Columna = 'efectivo' | 'deposito' | 'tarjeta' | 'paypal' | 'otros';

interface Acumulado {
  pagos: number;

  efectivo: number;

  deposito: number;

  tarjeta: number;

  paypal: number;

  otros: number;

  total: number;
}

const COLUMNA_POR_METODO: Record<FacturacionReporteMetodoPago, Columna> = {
  [FacturacionReporteMetodoPago.EFECTIVO]: 'efectivo',

  [FacturacionReporteMetodoPago.DEPOSITO]: 'deposito',

  [FacturacionReporteMetodoPago.TARJETA]: 'tarjeta',

  [FacturacionReporteMetodoPago.PAYPAL]: 'paypal',

  [FacturacionReporteMetodoPago.PENDIENTE]: 'otros',

  [FacturacionReporteMetodoPago.OTRO]: 'otros',
};

/** Dinero con dos decimales: evita que 0.1 + 0.2 llegue a Excel como 0.30000000000000004. */
function redondear(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

function vacio(): Acumulado {
  return {
    pagos: 0,
    efectivo: 0,
    deposito: 0,
    tarjeta: 0,
    paypal: 0,
    otros: 0,
    total: 0,
  };
}

function sumar(acumulado: Acumulado, pago: PagoReporteRow): void {
  const columna = COLUMNA_POR_METODO[pago.metodoPago] ?? 'otros';

  acumulado.pagos += 1;

  acumulado[columna] += pago.montoPagado;

  acumulado.total += pago.montoPagado;
}

function cerrar(acumulado: Acumulado): Acumulado {
  return {
    pagos: acumulado.pagos,
    efectivo: redondear(acumulado.efectivo),
    deposito: redondear(acumulado.deposito),
    tarjeta: redondear(acumulado.tarjeta),
    paypal: redondear(acumulado.paypal),
    otros: redondear(acumulado.otros),
    total: redondear(acumulado.total),
  };
}

/** Agrega los pagos del rango; no consulta nada, así se puede probar sin base de datos. */
export class CobranzaReporteDataBuilder {
  static build(params: {
    metadata: CobranzaReporteMetadata;
    pagos: PagoReporteRow[];
    facturas: FacturaReporteRow[];
  }): CobranzaReporteData {
    const { metadata, pagos, facturas } = params;

    return {
      metadata,

      resumen: this.buildResumen(pagos),

      cobradores: this.buildCobradores(pagos),

      cuadreDiario: this.buildCuadreDiario(pagos),

      pagos,

      facturas,
    };
  }

  private static buildResumen(pagos: PagoReporteRow[]): CobranzaReporteResumen {
    const total = redondear(
      pagos.reduce((suma, pago) => suma + pago.montoPagado, 0),
    );

    const sinCobrador = pagos.filter((pago) => pago.cobradorId === null);

    return {
      totalCobrado: total,

      cantidadPagos: pagos.length,

      clientesDistintos: new Set(pagos.map((pago) => pago.clienteId)).size,

      facturasDistintas: new Set(pagos.map((pago) => pago.facturaInternetId))
        .size,

      promedioPorPago: pagos.length > 0 ? redondear(total / pagos.length) : 0,

      pagosSinCobrador: sinCobrador.length,

      montoSinCobrador: redondear(
        sinCobrador.reduce((suma, pago) => suma + pago.montoPagado, 0),
      ),

      porMetodo: this.participacion(pagos, (pago) => pago.metodoPago, total),

      porOrigen: this.participacion(pagos, (pago) => pago.origen, total),
    };
  }

  private static participacion(
    pagos: PagoReporteRow[],
    clave: (pago: PagoReporteRow) => string,
    total: number,
  ): CobranzaReporteParticipacion[] {
    const grupos = new Map<string, { pagos: number; monto: number }>();

    for (const pago of pagos) {
      const grupo = grupos.get(clave(pago)) ?? { pagos: 0, monto: 0 };

      grupo.pagos += 1;

      grupo.monto += pago.montoPagado;

      grupos.set(clave(pago), grupo);
    }

    return [...grupos.entries()]
      .map(([claveGrupo, grupo]) => ({
        clave: claveGrupo,

        pagos: grupo.pagos,

        monto: redondear(grupo.monto),

        porcentaje: total > 0 ? grupo.monto / total : 0,
      }))
      .sort((a, b) => b.monto - a.monto);
  }

  private static buildCobradores(
    pagos: PagoReporteRow[],
  ): CobranzaReporteCobradorRow[] {
    const grupos = new Map<
      number | null,
      { nombre: string | null; acumulado: Acumulado }
    >();

    for (const pago of pagos) {
      const grupo = grupos.get(pago.cobradorId) ?? {
        nombre: pago.cobradorNombre,

        acumulado: vacio(),
      };

      sumar(grupo.acumulado, pago);

      grupos.set(pago.cobradorId, grupo);
    }

    return [...grupos.entries()]
      .map(([cobradorId, grupo]) => ({
        cobradorId,

        cobradorNombre: grupo.nombre,

        ...cerrar(grupo.acumulado),
      }))
      .sort((a, b) => b.total - a.total);
  }

  private static buildCuadreDiario(
    pagos: PagoReporteRow[],
  ): CobranzaReporteCuadreRow[] {
    const grupos = new Map<
      string,
      {
        dia: string;
        cobradorId: number | null;
        nombre: string | null;
        acumulado: Acumulado;
      }
    >();

    for (const pago of pagos) {
      const dia = dayjs(pago.fechaPago).tz(TZ).format('YYYY-MM-DD');

      const llave = `${dia}|${pago.cobradorId ?? 'sin'}`;

      const grupo = grupos.get(llave) ?? {
        dia,

        cobradorId: pago.cobradorId,

        nombre: pago.cobradorNombre,

        acumulado: vacio(),
      };

      sumar(grupo.acumulado, pago);

      grupos.set(llave, grupo);
    }

    return [...grupos.values()]
      .map((grupo) => ({
        dia: grupo.dia,

        cobradorId: grupo.cobradorId,

        cobradorNombre: grupo.nombre,

        ...cerrar(grupo.acumulado),
      }))
      .sort(
        (a, b) =>
          a.dia.localeCompare(b.dia) ||
          (a.cobradorNombre ?? '').localeCompare(b.cobradorNombre ?? '', 'es'),
      );
  }
}
