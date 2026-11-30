import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  ContextoEtapaJornada,
  TAREAS_PROGRAMADAS,
  TareasProgramadasPort,
} from 'src/modules/tareas-programadas/public/tareas-programadas.facade.port';
import { FaseJornada } from 'src/modules/tareas-programadas/public/tareas-programadas.types';
import { DespacharComunicacionesUseCase } from '../../application/use-cases/despachar-comunicaciones.use-case';
import { HayComunicacionesPorDespacharUseCase } from '../../application/use-cases/hay-comunicaciones-por-despachar.use-case';
import { claveDespacho } from '../../domain/policies/comunicacion.policy';

const TAREA = 'DESPACHAR_COMUNICACIONES';

/** Fases de envío de la jornada (guía de cobranza §4.2). */
const FASES_ENVIO = [
  FaseJornada.ENVIO_FACTURACION,
  FaseJornada.ENVIO_COBRANZA,
] as const;

/**
 * Despacha la cola de comunicaciones en las dos fases de envío de la jornada
 * y en cada repaso (lo que venció o falló). No tiene horario propio.
 */
@Injectable()
export class DespachoComunicacionesCron implements OnModuleInit {
  constructor(
    private readonly despachar: DespacharComunicacionesUseCase,
    private readonly hayPorDespachar: HayComunicacionesPorDespacharUseCase,
    @Inject(TAREAS_PROGRAMADAS)
    private readonly tareas: TareasProgramadasPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  onModuleInit(): void {
    for (const fase of FASES_ENVIO) {
      this.tareas.registrarEtapa({
        tarea: TAREA,
        fase,
        orden: 10,
        ejecutar: (etapa) => this.despacharEn(etapa, fase),
      });
    }
  }

  private async despacharEn(
    etapa: ContextoEtapaJornada,
    fase: FaseJornada,
  ): Promise<void> {
    if (!(await this.hayPorDespachar.execute())) return;

    await etapa.ejecutarPaso({
      clave: claveDespacho(fase, this.reloj.ahora()),
      tarea: TAREA,
      trabajo: async (contexto) => {
        const r = await this.despachar.execute({
          continuar: () => contexto.sigueVigente() && etapa.dentroDeVentana(),
        });
        contexto.contarProcesados(
          r.enviadas +
            r.reintentos +
            r.fallidas +
            r.omitidas +
            r.noEntregables +
            r.sinConfirmar,
        );
        contexto.anotar('enviadas', r.enviadas);
        contexto.anotar('reintentos', r.reintentos);
        contexto.anotar('omitidas', r.omitidas);
        contexto.anotar('noEntregables', r.noEntregables);
        contexto.anotar('abandonadas', r.abandonadas);
        contexto.anotar('proveedorNoDisponible', r.proveedorNoDisponible);
        for (const e of r.errores) {
          contexto.registrarError(`comunicacion-${e.comunicacionId}`, e.codigo);
        }
      },
    });
  }
}
