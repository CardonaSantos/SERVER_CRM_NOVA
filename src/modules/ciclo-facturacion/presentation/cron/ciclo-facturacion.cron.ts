import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import {
  ContextoEtapaJornada,
  TAREAS_PROGRAMADAS,
  TareasProgramadasPort,
} from 'src/modules/tareas-programadas/public/tareas-programadas.facade.port';
import { FaseJornada } from 'src/modules/tareas-programadas/public/tareas-programadas.types';
import {
  TotalesAvisos,
  TotalesGeneracion,
} from '../../application/ports/avisos-oficina.port';
import { AvisarResumenAvisosUseCase } from '../../application/use-cases/avisar-resumen-avisos.use-case';
import { AvisarResumenGeneracionUseCase } from '../../application/use-cases/avisar-resumen-generacion.use-case';
import { EncolarAvisosZonaUseCase } from '../../application/use-cases/encolar-avisos-zona.use-case';
import { GenerarFacturasZonaUseCase } from '../../application/use-cases/generar-facturas-zona.use-case';
import { ListarZonasCicloUseCase } from '../../application/use-cases/listar-zonas-ciclo.use-case';
import { AvisoCiclo } from '../../domain/enums/aviso-ciclo.enum';
import { CicloFacturacionInterrumpidoError } from '../../domain/errors/ciclo-facturacion.errors';
import { tocaAviso } from '../../domain/policies/aviso-ciclo.policy';
import { cicloDeGeneracion } from '../../domain/policies/calendario-ciclo.policy';

const GENERAR_FACTURAS = 'GENERAR_FACTURAS';

/** Etapa y orden de cada aviso; los nombres son los de las etapas anteriores. */
const ETAPAS_AVISO: { aviso: AvisoCiclo; tarea: string; orden: number }[] = [
  {
    aviso: AvisoCiclo.RECORDATORIO_1,
    tarea: 'ENVIAR_RECORDATORIO_1',
    orden: 30,
  },
  {
    aviso: AvisoCiclo.RECORDATORIO_2,
    tarea: 'ENVIAR_RECORDATORIO_2',
    orden: 40,
  },
  { aviso: AvisoCiclo.DIA_PAGO, tarea: 'ENVIAR_AVISO_DIA_PAGO', orden: 50 },
];

/**
 * Etapas de facturación de la jornada (guía de cobranza §4.2). La generación
 * es un paso por zona y periodo: si se perdió su día, se hace en la siguiente
 * jornada hasta el día de pago (C23); lo interrumpido queda fallido y se
 * retoma sin repetir facturas ni avisos. Los recordatorios y el aviso de día
 * de pago se encolan solo en su día (no salen tarde) y también se retoman.
 */
@Injectable()
export class CicloFacturacionCron implements OnModuleInit {
  constructor(
    private readonly zonas: ListarZonasCicloUseCase,
    private readonly generar: GenerarFacturasZonaUseCase,
    private readonly resumen: AvisarResumenGeneracionUseCase,
    private readonly encolar: EncolarAvisosZonaUseCase,
    private readonly resumenAvisos: AvisarResumenAvisosUseCase,
    @Inject(TAREAS_PROGRAMADAS)
    private readonly tareas: TareasProgramadasPort,
  ) {}

  onModuleInit(): void {
    this.tareas.registrarEtapa({
      tarea: GENERAR_FACTURAS,
      fase: FaseJornada.FACTURACION,
      orden: 10,
      ejecutar: (etapa) => this.generarFacturas(etapa),
    });
    for (const { aviso, tarea, orden } of ETAPAS_AVISO) {
      this.tareas.registrarEtapa({
        tarea,
        fase: FaseJornada.FACTURACION,
        orden,
        ejecutar: (etapa) => this.encolarAvisos(etapa, aviso, tarea),
      });
    }
  }

  private async encolarAvisos(
    etapa: ContextoEtapaJornada,
    aviso: AvisoCiclo,
    tarea: string,
  ): Promise<void> {
    const totales: TotalesAvisos = {
      zonas: 0,
      facturas: 0,
      encolados: 0,
      yaRegistrados: 0,
      errores: 0,
      sinPlantilla: false,
    };

    for (const zona of await this.zonas.execute()) {
      if (!tocaAviso(zona, aviso, etapa.fechaOperativa)) continue;

      await etapa.ejecutarPaso({
        clave: `${tarea}:zona-${zona.zonaId}:${etapa.fechaOperativa}`,
        tarea,
        facturacionZonaId: zona.zonaId,
        trabajo: async (contexto) => {
          const r = await this.encolar.execute({
            zonaId: zona.zonaId,
            aviso,
            continuar: () => contexto.sigueVigente() && etapa.dentroDeVentana(),
          });
          totales.zonas++;
          totales.facturas += r.facturas;
          totales.encolados += r.encolados;
          totales.yaRegistrados += r.yaRegistrados;
          totales.errores += r.errores.length;
          totales.sinPlantilla ||= r.sinPlantilla;

          contexto.contarProcesados(r.facturas);
          contexto.anotar('encolados', r.encolados);
          contexto.anotar('yaRegistrados', r.yaRegistrados);
          contexto.anotar('sinPlantilla', r.sinPlantilla);
          for (const e of r.errores) {
            contexto.registrarError(e.referencia, e.codigo);
          }
          if (r.interrumpida) throw new CicloFacturacionInterrumpidoError();
        },
      });
    }

    await this.resumenAvisos.execute({
      aviso,
      fechaOperativa: etapa.fechaOperativa,
      totales,
    });
  }

  private async generarFacturas(etapa: ContextoEtapaJornada): Promise<void> {
    const totales: TotalesGeneracion = {
      zonas: 0,
      clientes: 0,
      emitidas: 0,
      yaEmitidas: 0,
      pagadasPorAdelantado: 0,
      noFacturables: 0,
      avisosEncolados: 0,
      errores: 0,
      sinPlantilla: false,
    };

    for (const zona of await this.zonas.execute()) {
      const ciclo = cicloDeGeneracion(zona, etapa.fechaOperativa);
      if (!ciclo) continue;

      await etapa.ejecutarPaso({
        // Una por zona y mes de generación: así se puede poner al día.
        clave: `${GENERAR_FACTURAS}:zona-${zona.zonaId}:${ciclo.fechaGeneracion.slice(0, 7)}`,
        tarea: GENERAR_FACTURAS,
        facturacionZonaId: zona.zonaId,
        trabajo: async (contexto) => {
          const r = await this.generar.execute({
            zona,
            periodo: ciclo.periodo,
            avisar: ciclo.esDiaDeGeneracion,
            continuar: () => contexto.sigueVigente() && etapa.dentroDeVentana(),
          });
          totales.zonas++;
          totales.clientes += r.clientes;
          totales.emitidas += r.emitidas;
          totales.yaEmitidas += r.yaEmitidas;
          totales.pagadasPorAdelantado += r.pagadasPorAdelantado;
          totales.noFacturables += r.noFacturables;
          totales.avisosEncolados += r.avisosEncolados;
          totales.errores += r.errores.length;
          totales.sinPlantilla ||= r.sinPlantilla;

          contexto.contarProcesados(r.clientes);
          contexto.anotar('periodo', ciclo.periodo);
          contexto.anotar('alDia', ciclo.esDiaDeGeneracion);
          contexto.anotar('emitidas', r.emitidas);
          contexto.anotar('yaEmitidas', r.yaEmitidas);
          contexto.anotar('pagadasPorAdelantado', r.pagadasPorAdelantado);
          contexto.anotar('noFacturables', r.noFacturables);
          contexto.anotar('avisosEncolados', r.avisosEncolados);
          contexto.anotar('sinPlantilla', r.sinPlantilla);
          for (const e of r.errores) {
            contexto.registrarError(e.referencia, e.codigo);
          }
          if (r.interrumpida) throw new CicloFacturacionInterrumpidoError();
        },
      });
    }

    await this.resumen.execute({
      fechaOperativa: etapa.fechaOperativa,
      totales,
    });
  }
}
