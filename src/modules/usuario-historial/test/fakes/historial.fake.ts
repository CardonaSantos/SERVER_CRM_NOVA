import {
  crearResultadoPaginado,
  Paginacion,
} from 'src/common/hexagonal/paginacion';
import { HistorialHojaPort } from '../../application/ports/historial-hoja.port';
import { TipoHistorial } from '../../domain/enums/tipo-historial.enum';
import {
  HistorialQueryPort,
  PeriodoResumen,
} from '../../domain/ports/historial-query.port';
import {
  FiltrosHistorial,
  RegistroHistorial,
  ResumenHistorial,
} from '../../domain/read-models/historial.read-model';

/** Consultas en memoria: recuerda lo que le pidieron. */
export class HistorialQueryFake implements HistorialQueryPort {
  readonly usuarios = new Set<number>();
  readonly pedidos: {
    tipo: TipoHistorial;
    filtros: FiltrosHistorial;
    paginacion: Paginacion;
  }[] = [];
  registros: RegistroHistorial[] = [];
  /** Total que dice tener, aunque no devuelva todas las filas. */
  total: number | null = null;

  existeUsuario(usuarioId: number): Promise<boolean> {
    return Promise.resolve(this.usuarios.has(usuarioId));
  }

  findMany(
    tipo: TipoHistorial,
    filtros: FiltrosHistorial,
    paginacion: Paginacion,
  ) {
    this.pedidos.push({ tipo, filtros, paginacion });

    return Promise.resolve(
      crearResultadoPaginado(
        this.registros,
        this.total ?? this.registros.length,
        paginacion,
      ),
    );
  }

  resumen(periodo: PeriodoResumen): Promise<ResumenHistorial> {
    return Promise.resolve({
      ticketsResueltos: periodo.usuarioId,
      ticketsPendientes: 0,
      ticketsCreados: 0,
      pagos: { cantidad: 0, monto: 0 },
      facturasCreadas: 0,
      instalaciones: 0,
      desinstalaciones: 0,
      rutas: 0,
    });
  }
}

export class HistorialHojaFake implements HistorialHojaPort {
  readonly generadas: { tipo: TipoHistorial; filas: number }[] = [];

  generar(tipo: TipoHistorial, registros: RegistroHistorial[]) {
    this.generadas.push({ tipo, filas: registros.length });
    return Promise.resolve(Buffer.from('xlsx'));
  }
}
