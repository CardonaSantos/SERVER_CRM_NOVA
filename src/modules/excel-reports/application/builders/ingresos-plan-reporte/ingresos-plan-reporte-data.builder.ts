import type {
  IngresosPlanClienteRow,
  IngresosPlanFacturacionRow,
  IngresosPlanInfo,
  IngresosPlanMotivoSinFacturar,
  IngresosPlanPeriodoRow,
  IngresosPlanReporteData,
  IngresosPlanReporteMetadata,
  IngresosPlanReporteResumen,
  IngresosPlanRow,
  IngresosPlanSinFacturarRow,
} from '../../../domain/read-models/ingresos-plan-reporte/ingresos-plan-reporte-data';

import { FacturacionReporteMoneyHelper as Money } from '../facturacion-reporte/facturacion-reporte-money.helper';

export interface IngresosPlanBuilderInput {
  metadata: IngresosPlanReporteMetadata;

  planes: IngresosPlanInfo[];

  clientes: IngresosPlanClienteRow[];

  facturacion: IngresosPlanFacturacionRow[];
}

export const SIN_PLAN = 'Sin plan';

/** Fracción 0–1: el formato de porcentaje de Excel la multiplica por 100. */
const fraccion = (parte: number, total: number): number =>
  total > 0 ? parte / total : 0;

interface Acumulado {
  facturables: number;

  suspendidos: number;

  facturas: number;

  facturado: number;

  cobrado: number;

  pendiente: number;
}

const vacio = (): Acumulado => ({
  facturables: 0,
  suspendidos: 0,
  facturas: 0,
  facturado: 0,
  cobrado: 0,
  pendiente: 0,
});

export class IngresosPlanReporteDataBuilder {
  /** Mismas condiciones con las que se genera la factura mensual (como el dashboard). */
  static motivoSinFacturar(
    cliente: IngresosPlanClienteRow,
  ): IngresosPlanMotivoSinFacturar | null {
    if (!cliente.activo) return null;

    if (cliente.tieneFechaDesinstalacion) return 'FECHA_DE_DESINSTALACION';

    if (cliente.planId === null) return 'SIN_PLAN';

    if (cliente.zonaId === null) return 'SIN_ZONA';

    return null;
  }

  static build(input: IngresosPlanBuilderInput): IngresosPlanReporteData {
    const infoPorPlan = new Map(input.planes.map((p) => [p.planId, p]));

    const nombreDe = (planId: number | null): string =>
      planId === null
        ? SIN_PLAN
        : (infoPorPlan.get(planId)?.nombre ?? `Plan ${planId}`);

    // clave: planId o 0 para «sin plan»
    const porPlan = new Map<number, Acumulado>();

    const acumulado = (planId: number | null): Acumulado => {
      const clave = planId ?? 0;

      const actual = porPlan.get(clave) ?? vacio();

      porPlan.set(clave, actual);

      return actual;
    };

    const sinFacturar: IngresosPlanSinFacturarRow[] = [];

    for (const cliente of input.clientes) {
      const motivo = this.motivoSinFacturar(cliente);

      if (motivo) {
        sinFacturar.push({
          clienteId: cliente.clienteId,
          nombre: cliente.nombre,
          zona: cliente.zona,
          plan: cliente.planId === null ? null : nombreDe(cliente.planId),
          motivo,
        });
      }

      // Un cliente sin plan no aporta ingreso: solo aparece en «sin facturar».
      if (cliente.planId === null) continue;

      const fila = acumulado(cliente.planId);

      if (!cliente.activo) fila.suspendidos += 1;
      else if (!motivo) fila.facturables += 1;
    }

    const porPeriodo: IngresosPlanPeriodoRow[] = [];

    for (const fila of input.facturacion) {
      const total = acumulado(fila.planId);

      total.facturas += fila.facturas;

      total.facturado = Money.sum([total.facturado, fila.facturado]);

      total.cobrado = Money.sum([total.cobrado, fila.cobrado]);

      total.pendiente = Money.sum([total.pendiente, fila.pendiente]);

      porPeriodo.push({
        plan: nombreDe(fila.planId),
        periodo: fila.periodo,
        facturas: fila.facturas,
        facturado: fila.facturado,
        cobrado: fila.cobrado,
        pendiente: fila.pendiente,
        porcentajeCobrado: fraccion(fila.cobrado, fila.facturado),
      });
    }

    porPeriodo.sort(
      (a, b) =>
        a.periodo.localeCompare(b.periodo) || a.plan.localeCompare(b.plan, 'es'),
    );

    sinFacturar.sort(
      (a, b) =>
        a.motivo.localeCompare(b.motivo) || a.nombre.localeCompare(b.nombre, 'es'),
    );

    const planes = this.buildPlanes(porPlan, infoPorPlan, nombreDe);

    return {
      metadata: input.metadata,

      resumen: this.buildResumen(planes, porPlan, infoPorPlan, sinFacturar.length),

      planes,

      porPeriodo,

      sinFacturar,
    };
  }

  private static buildPlanes(
    porPlan: Map<number, Acumulado>,
    infoPorPlan: Map<number, IngresosPlanInfo>,
    nombreDe: (planId: number | null) => string,
  ): IngresosPlanRow[] {
    const filas: IngresosPlanRow[] = [];

    for (const [clave, datos] of porPlan) {
      const info = clave === 0 ? undefined : infoPorPlan.get(clave);

      const precio = info?.precio ?? null;

      filas.push({
        plan: nombreDe(clave === 0 ? null : clave),
        velocidad: info?.velocidad ?? null,
        precio,
        estadoPlan: info?.estado ?? '—',
        clientesFacturables: datos.facturables,
        clientesSuspendidos: datos.suspendidos,
        ingresoMensualEsperado: Money.fromCents(
          Money.toCents(precio ?? 0) * datos.facturables,
        ),
        porcentajeDelIngreso: 0,
        facturas: datos.facturas,
        facturado: datos.facturado,
        cobrado: datos.cobrado,
        pendiente: datos.pendiente,
        porcentajeCobrado: fraccion(datos.cobrado, datos.facturado),
      });
    }

    const totalCents = filas.reduce(
      (total, f) => total + Money.toCents(f.ingresoMensualEsperado),
      0,
    );

    for (const fila of filas) {
      fila.porcentajeDelIngreso = fraccion(
        Money.toCents(fila.ingresoMensualEsperado),
        totalCents,
      );
    }

    return filas.sort(
      (a, b) =>
        b.ingresoMensualEsperado - a.ingresoMensualEsperado ||
        b.facturado - a.facturado ||
        a.plan.localeCompare(b.plan, 'es'),
    );
  }

  private static buildResumen(
    planes: IngresosPlanRow[],
    porPlan: Map<number, Acumulado>,
    infoPorPlan: Map<number, IngresosPlanInfo>,
    activosSinFacturar: number,
  ): IngresosPlanReporteResumen {
    const suma = (valores: number[]): number => Money.sum(valores);

    const facturables = planes.reduce((t, p) => t + p.clientesFacturables, 0);

    const esperado = suma(planes.map((p) => p.ingresoMensualEsperado));

    const facturado = suma(planes.map((p) => p.facturado));

    const cobrado = suma(planes.map((p) => p.cobrado));

    const detenido = suma(
      [...porPlan].map(([clave, datos]) =>
        Money.fromCents(
          Money.toCents(infoPorPlan.get(clave)?.precio ?? 0) * datos.suspendidos,
        ),
      ),
    );

    return {
      clientesFacturables: facturables,

      clientesSuspendidos: planes.reduce((t, p) => t + p.clientesSuspendidos, 0),

      ingresoMensualEsperado: esperado,

      ingresoDetenidoPorSuspension: detenido,

      ingresoPromedioPorCliente: Money.average(Money.toCents(esperado), facturables),

      facturas: planes.reduce((t, p) => t + p.facturas, 0),

      facturado,

      cobrado,

      pendiente: suma(planes.map((p) => p.pendiente)),

      porcentajeCobrado: fraccion(cobrado, facturado),

      activosSinFacturar,
    };
  }
}
