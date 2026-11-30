import { AvisoCiclo } from '../../domain/enums/aviso-ciclo.enum';

export const AVISOS_OFICINA = Symbol('AVISOS_OFICINA');

export type TotalesGeneracion = {
  zonas: number;
  clientes: number;
  emitidas: number;
  yaEmitidas: number;
  pagadasPorAdelantado: number;
  noFacturables: number;
  avisosEncolados: number;
  errores: number;
  /** Faltó la plantilla del aviso: no se encoló ninguno. */
  sinPlantilla: boolean;
};

export type TotalesAvisos = {
  zonas: number;
  facturas: number;
  encolados: number;
  yaRegistrados: number;
  errores: number;
  sinPlantilla: boolean;
};

/** Resúmenes de la jornada para todos menos el técnico. Nunca lanza. */
export interface AvisosOficinaPort {
  /** Un resumen de la generación con el total de las zonas trabajadas. */
  generacion(fechaOperativa: string, totales: TotalesGeneracion): Promise<void>;

  /** Un resumen por tipo de aviso con el total de las zonas trabajadas. */
  avisos(
    aviso: AvisoCiclo,
    fechaOperativa: string,
    totales: TotalesAvisos,
  ): Promise<void>;
}
