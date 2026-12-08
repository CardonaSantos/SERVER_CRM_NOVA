import { dayjs } from 'src/Utils/dayjs.config';

import { TZ } from 'src/Utils/tzgt';

import type {
  ProductividadCargaRow,
  ProductividadReporteData,
  ProductividadReporteMetadata,
  ProductividadReporteResumen,
  ProductividadTecnicoInfo,
  ProductividadTecnicoRow,
  ProductividadTrabajoRow,
} from '../../../domain/read-models/productividad-reporte/productividad-reporte-data';

export interface ProductividadBuilderInput {
  metadata: ProductividadReporteMetadata;

  tecnicos: ProductividadTecnicoInfo[];

  trabajos: ProductividadTrabajoRow[];

  carga: ProductividadCargaRow[];
}

/** Promedio entero de los valores medidos; `null` si ninguno lo está. */
const promedio = (valores: Array<number | null>): number | null => {
  const medidos = valores.filter((v): v is number => v !== null);

  return medidos.length === 0
    ? null
    : Math.round(medidos.reduce((a, b) => a + b, 0) / medidos.length);
};

export class ProductividadReporteDataBuilder {
  static build(input: ProductividadBuilderInput): ProductividadReporteData {
    const nombres = new Map(input.tecnicos.map((t) => [t.tecnicoId, t.nombre]));

    // Quien trabajó en el rango aparece aunque ya no esté activo.
    for (const trabajo of input.trabajos) {
      if (!nombres.has(trabajo.tecnicoId)) {
        nombres.set(trabajo.tecnicoId, trabajo.tecnicoNombre);
      }
    }

    const cargaPorTecnico = new Map(
      input.carga.map((c) => [c.tecnicoId, c.ticketsAbiertos]),
    );

    const tecnicos = [...nombres].map(([tecnicoId, nombre]) =>
      this.buildTecnico(
        tecnicoId,
        nombre,
        input.trabajos.filter((t) => t.tecnicoId === tecnicoId),
        cargaPorTecnico.get(tecnicoId) ?? 0,
      ),
    );

    tecnicos.sort(
      (a, b) =>
        b.totalTrabajos - a.totalTrabajos ||
        a.nombre.localeCompare(b.nombre, 'es'),
    );

    const trabajos = [...input.trabajos].sort(
      (a, b) =>
        b.finalizadoEn.getTime() - a.finalizadoEn.getTime() ||
        a.tecnicoNombre.localeCompare(b.tecnicoNombre, 'es'),
    );

    return {
      metadata: input.metadata,

      resumen: this.buildResumen(tecnicos, input.trabajos),

      tecnicos,

      trabajos,
    };
  }

  private static buildTecnico(
    tecnicoId: number,
    nombre: string,
    trabajos: ProductividadTrabajoRow[],
    ticketsAbiertosAhora: number,
  ): ProductividadTecnicoRow {
    const tickets = trabajos.filter((t) => t.tipo === 'TICKET');

    const instalaciones = trabajos.filter((t) => t.tipo === 'INSTALACION');

    const desinstalaciones = trabajos.filter((t) => t.tipo === 'DESINSTALACION');

    const dias = new Set(
      trabajos.map((t) => dayjs(t.finalizadoEn).tz(TZ).format('YYYY-MM-DD')),
    );

    const conEquipo = desinstalaciones.filter((t) => t.equipoRecuperado !== null);

    const recuperados = conEquipo.filter((t) => t.equipoRecuperado === true).length;

    return {
      tecnicoId,

      nombre,

      totalTrabajos: trabajos.length,

      diasConTrabajo: dias.size,

      trabajosPorDiaActivo: dias.size === 0 ? 0 : trabajos.length / dias.size,

      ticketsResueltos: tickets.length,

      ticketsComoResponsable: tickets.filter((t) => t.rol === 'RESPONSABLE').length,

      tiempoPromedioTicketMinutos: promedio(tickets.map((t) => t.tiempoMinutos)),

      resolucionPromedioMinutos: promedio(tickets.map((t) => t.tiempoTotalMinutos)),

      instalaciones: instalaciones.length,

      instalacionesComoResponsable: instalaciones.filter(
        (t) => t.rol === 'RESPONSABLE',
      ).length,

      tiempoPromedioInstalacionMinutos: promedio(
        instalaciones.map((t) => t.tiempoMinutos),
      ),

      desinstalaciones: desinstalaciones.length,

      equiposRecuperados: recuperados,

      // Sobre las desinstalaciones que tenían equipo por retirar.
      porcentajeEquipoRecuperado: conEquipo.length === 0 ? 0 : recuperados / conEquipo.length,

      ticketsAbiertosAhora,
    };
  }

  private static buildResumen(
    tecnicos: ProductividadTecnicoRow[],
    trabajos: ProductividadTrabajoRow[],
  ): ProductividadReporteResumen {
    const conTrabajo = tecnicos.filter((t) => t.totalTrabajos > 0).length;

    return {
      tecnicosConTrabajo: conTrabajo,

      tecnicosSinActividad: tecnicos.length - conTrabajo,

      totalTrabajos: trabajos.length,

      tickets: trabajos.filter((t) => t.tipo === 'TICKET').length,

      instalaciones: trabajos.filter((t) => t.tipo === 'INSTALACION').length,

      desinstalaciones: trabajos.filter((t) => t.tipo === 'DESINSTALACION').length,

      promedioTrabajosPorTecnico:
        conTrabajo === 0 ? 0 : trabajos.length / conTrabajo,
    };
  }
}
