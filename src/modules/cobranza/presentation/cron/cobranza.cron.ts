import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import {
  ContextoEtapaJornada,
  ContextoTareaProgramada,
  TAREAS_PROGRAMADAS,
  TareasProgramadasPort,
} from 'src/modules/tareas-programadas/public/tareas-programadas.facade.port';
import { FaseJornada } from 'src/modules/tareas-programadas/public/tareas-programadas.types';
import { ConfiguracionCorteZonaReadModel } from 'src/modules/zona-facturacion/public/zona-facturacion.types';
import { ArmarLoteCorteUseCase } from '../../application/use-cases/armar-lote-corte.use-case';
import { EvaluarMoraZonaUseCase } from '../../application/use-cases/evaluar-mora-zona.use-case';
import { ListarZonasCobranzaUseCase } from '../../application/use-cases/listar-zonas-cobranza.use-case';
import { ReconciliarSuspendidosUseCase } from '../../application/use-cases/reconciliar-suspendidos.use-case';

const RECONCILIAR_SUSPENDIDOS = 'RECONCILIAR_SUSPENDIDOS';
const EVALUAR_MORA = 'EVALUAR_MORA';
const ARMAR_LOTE_CORTE = 'ARMAR_LOTE_CORTE';

/**
 * Etapas de cobranza de la jornada (guía de cobranza §4.2): primero la
 * revisión de los suspendidos (un paso para todas las zonas, así un cliente
 * reconectado que sigue en mora abre caso ese mismo día), luego la evaluación
 * de la mora y el lote del día, un paso por zona con su candado. La
 * liberación y ejecución de lotes están en `corte.cron.ts`.
 */
@Injectable()
export class CobranzaCron implements OnModuleInit {
  constructor(
    private readonly zonas: ListarZonasCobranzaUseCase,
    private readonly evaluar: EvaluarMoraZonaUseCase,
    private readonly armar: ArmarLoteCorteUseCase,
    private readonly reconciliar: ReconciliarSuspendidosUseCase,
    @Inject(TAREAS_PROGRAMADAS)
    private readonly tareas: TareasProgramadasPort,
  ) {}

  onModuleInit(): void {
    this.tareas.registrarEtapa({
      tarea: RECONCILIAR_SUSPENDIDOS,
      fase: FaseJornada.COBRANZA,
      orden: 5,
      ejecutar: async (etapa) => {
        await etapa.ejecutarPaso({
          clave: `${RECONCILIAR_SUSPENDIDOS}:${etapa.fechaOperativa}`,
          tarea: RECONCILIAR_SUSPENDIDOS,
          trabajo: (contexto) => this.reconciliarSuspendidos(etapa, contexto),
        });
      },
    });
    this.tareas.registrarEtapa({
      tarea: EVALUAR_MORA,
      fase: FaseJornada.COBRANZA,
      orden: 10,
      ejecutar: (etapa) => this.porZona(etapa, EVALUAR_MORA, this.evaluarZona),
    });
    this.tareas.registrarEtapa({
      tarea: ARMAR_LOTE_CORTE,
      fase: FaseJornada.COBRANZA,
      orden: 30,
      ejecutar: (etapa) =>
        this.porZona(etapa, ARMAR_LOTE_CORTE, this.armarLote),
    });
  }

  private async porZona(
    etapa: ContextoEtapaJornada,
    tarea: string,
    trabajo: (
      zona: ConfiguracionCorteZonaReadModel,
      etapa: ContextoEtapaJornada,
      contexto: ContextoTareaProgramada,
    ) => Promise<void>,
  ): Promise<void> {
    for (const zona of await this.zonas.execute()) {
      await etapa.ejecutarPaso({
        clave: `${tarea}:zona-${zona.zonaId}:${etapa.fechaOperativa}`,
        tarea,
        facturacionZonaId: zona.zonaId,
        trabajo: (contexto) => trabajo(zona, etapa, contexto),
      });
    }
  }

  private async reconciliarSuspendidos(
    etapa: ContextoEtapaJornada,
    contexto: ContextoTareaProgramada,
  ): Promise<void> {
    const r = await this.reconciliar.execute({
      fechaOperativa: etapa.fechaOperativa,
      continuar: () => contexto.sigueVigente() && etapa.dentroDeVentana(),
    });
    contexto.contarProcesados(r.revisados);
    for (const [motivo, cantidad] of Object.entries(r.cerrados)) {
      contexto.anotar(`cerrados${motivo}`, cantidad);
    }
    contexto.anotar('sinFactura', r.sinFactura);
    contexto.anotar('interrumpida', r.interrumpida);
    for (const e of r.errores) contexto.registrarError(e.referencia, e.codigo);
  }

  private readonly evaluarZona = async (
    zona: ConfiguracionCorteZonaReadModel,
    etapa: ContextoEtapaJornada,
    contexto: ContextoTareaProgramada,
  ): Promise<void> => {
    const r = await this.evaluar.execute({
      zona,
      fechaOperativa: etapa.fechaOperativa,
      continuar: () => contexto.sigueVigente() && etapa.dentroDeVentana(),
    });
    contexto.contarProcesados(r.evaluados);
    contexto.anotar('modo', zona.modoCorte);
    contexto.anotar('abiertos', r.abiertos);
    contexto.anotar('avisosActualizados', r.avisosActualizados);
    for (const [motivo, cantidad] of Object.entries(r.cerrados)) {
      contexto.anotar(`cerrados${motivo}`, cantidad);
    }
    contexto.anotar('interrumpida', r.interrumpida);
    for (const e of r.errores) contexto.registrarError(e.referencia, e.codigo);
  };

  private readonly armarLote = async (
    zona: ConfiguracionCorteZonaReadModel,
    etapa: ContextoEtapaJornada,
    contexto: ContextoTareaProgramada,
  ): Promise<void> => {
    const r = await this.armar.execute({
      zona,
      fechaOperativa: etapa.fechaOperativa,
    });
    contexto.contarProcesados(
      Object.values(r.renglones).reduce((s, n) => s + (n ?? 0), 0),
    );
    contexto.anotar('resultado', r.resultado);
    contexto.anotar('loteId', r.loteId);
    contexto.anotar('modo', r.modo);
    contexto.anotar('estado', r.estado);
    for (const [estado, cantidad] of Object.entries(r.renglones)) {
      contexto.anotar(`renglones${estado}`, cantidad ?? 0);
    }
    for (const e of r.errores) contexto.registrarError(e.referencia, e.codigo);
  };
}
