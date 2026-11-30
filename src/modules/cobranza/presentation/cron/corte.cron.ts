import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  ContextoEtapaJornada,
  ContextoTareaProgramada,
  TAREAS_PROGRAMADAS,
  TareasProgramadasPort,
} from 'src/modules/tareas-programadas/public/tareas-programadas.facade.port';
import { FaseJornada } from 'src/modules/tareas-programadas/public/tareas-programadas.types';
import { ConfiguracionCorteZonaReadModel } from 'src/modules/zona-facturacion/public/zona-facturacion.types';
import { EjecutarLoteCorteUseCase } from '../../application/use-cases/ejecutar-lote-corte.use-case';
import { LiberarLotesCorteUseCase } from '../../application/use-cases/liberar-lotes-corte.use-case';
import { ListarLotesPorEjecutarUseCase } from '../../application/use-cases/listar-lotes-por-ejecutar.use-case';
import { ListarZonasCobranzaUseCase } from '../../application/use-cases/listar-zonas-cobranza.use-case';
import { ListarZonasConLotesAbiertosUseCase } from '../../application/use-cases/listar-zonas-con-lotes-abiertos.use-case';
import { claveEjecucionCorte } from '../../domain/policies/ejecucion-corte.policy';

const LIBERAR_LOTES_CORTE = 'LIBERAR_LOTES_CORTE';
const EJECUTAR_CORTE = 'EJECUTAR_CORTE';

/**
 * Etapas que tocan lotes ya armados: antes de armar el de hoy se liberan los
 * viejos (orden 20) y al final se cortan los aprobados (orden 50). El corte
 * corre en la jornada y en cada repaso, solo dentro de la ventana.
 */
@Injectable()
export class CorteCron implements OnModuleInit {
  constructor(
    private readonly zonas: ListarZonasCobranzaUseCase,
    private readonly conLotes: ListarZonasConLotesAbiertosUseCase,
    private readonly liberar: LiberarLotesCorteUseCase,
    private readonly porEjecutar: ListarLotesPorEjecutarUseCase,
    private readonly ejecutar: EjecutarLoteCorteUseCase,
    @Inject(TAREAS_PROGRAMADAS)
    private readonly tareas: TareasProgramadasPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  onModuleInit(): void {
    this.tareas.registrarEtapa({
      tarea: LIBERAR_LOTES_CORTE,
      fase: FaseJornada.COBRANZA,
      orden: 20,
      ejecutar: (etapa) => this.liberarEn(etapa),
    });
    this.tareas.registrarEtapa({
      tarea: EJECUTAR_CORTE,
      fase: FaseJornada.COBRANZA,
      orden: 50,
      ejecutar: (etapa) => this.cortarEn(etapa),
    });
  }

  private async liberarEn(etapa: ContextoEtapaJornada): Promise<void> {
    const conLotes = await this.conLotes.execute();
    if (conLotes.length === 0) return;
    const configuradas = await this.zonas.execute();

    for (const zonaId of conLotes) {
      await etapa.ejecutarPaso({
        clave: `${LIBERAR_LOTES_CORTE}:zona-${zonaId}:${etapa.fechaOperativa}`,
        tarea: LIBERAR_LOTES_CORTE,
        facturacionZonaId: zonaId,
        trabajo: async (contexto) => {
          const r = await this.liberar.execute({
            zonaId,
            zona: configuradas.find((z) => z.zonaId === zonaId) ?? null,
            fechaOperativa: etapa.fechaOperativa,
          });
          contexto.contarProcesados(r.cancelados + r.descartados);
          contexto.anotar('cancelados', r.cancelados);
          contexto.anotar('descartados', r.descartados);
          for (const e of r.errores) {
            contexto.registrarError(e.referencia, e.codigo);
          }
        },
      });
    }
  }

  private async cortarEn(etapa: ContextoEtapaJornada): Promise<void> {
    if (!etapa.dentroDeVentana()) return;

    for (const zona of await this.zonas.execute()) {
      const { corteActivo, loteIds } = await this.porEjecutar.execute(zona);
      if (loteIds.length === 0) continue;

      await etapa.ejecutarPaso({
        // Apagado deja una sola nota al día; encendido, una por repaso.
        clave: corteActivo
          ? claveEjecucionCorte(zona.zonaId, this.reloj.ahora())
          : `${EJECUTAR_CORTE}:zona-${zona.zonaId}:${etapa.fechaOperativa}:apagado`,
        tarea: EJECUTAR_CORTE,
        facturacionZonaId: zona.zonaId,
        trabajo: async (contexto) => {
          contexto.anotar('corteActivo', corteActivo);
          contexto.anotar('lotes', loteIds.length);
          if (!corteActivo) return;
          await this.cortarLotes(zona, loteIds, etapa, contexto);
        },
      });
    }
  }

  private async cortarLotes(
    zona: ConfiguracionCorteZonaReadModel,
    loteIds: readonly number[],
    etapa: ContextoEtapaJornada,
    contexto: ContextoTareaProgramada,
  ): Promise<void> {
    const totales: Record<string, number> = {};
    for (const loteId of loteIds) {
      const r = await this.ejecutar.execute({
        loteId,
        zona,
        continuar: () => contexto.sigueVigente() && etapa.dentroDeVentana(),
      });
      for (const [resultado, cantidad] of Object.entries(r.conteo)) {
        totales[resultado] = (totales[resultado] ?? 0) + (cantidad ?? 0);
        contexto.contarProcesados(cantidad ?? 0);
      }
      for (const e of r.errores)
        contexto.registrarError(e.referencia, e.codigo);
      if (r.interrumpido) {
        contexto.anotar('interrumpido', true);
        break;
      }
    }
    for (const [resultado, cantidad] of Object.entries(totales)) {
      contexto.anotar(`renglones${resultado}`, cantidad);
    }
  }
}
