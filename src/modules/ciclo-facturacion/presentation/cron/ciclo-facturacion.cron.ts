import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import {
  ContextoEtapaJornada,
  TAREAS_PROGRAMADAS,
  TareasProgramadasPort,
} from 'src/modules/tareas-programadas/public/tareas-programadas.facade.port';
import { FaseJornada } from 'src/modules/tareas-programadas/public/tareas-programadas.types';
import { TotalesGeneracion } from '../../application/ports/avisos-oficina.port';
import { AvisarResumenGeneracionUseCase } from '../../application/use-cases/avisar-resumen-generacion.use-case';
import { GenerarFacturasZonaUseCase } from '../../application/use-cases/generar-facturas-zona.use-case';
import { ListarZonasCicloUseCase } from '../../application/use-cases/listar-zonas-ciclo.use-case';
import { CicloFacturacionInterrumpidoError } from '../../domain/errors/ciclo-facturacion.errors';
import { cicloDeGeneracion } from '../../domain/policies/calendario-ciclo.policy';

const GENERAR_FACTURAS = 'GENERAR_FACTURAS';

/**
 * Etapas de facturación de la jornada (guía de cobranza §4.2). La generación
 * es un paso por zona y periodo: si se perdió su día, se hace en la siguiente
 * jornada hasta el día de pago (C23); lo interrumpido queda fallido y se
 * retoma sin repetir facturas ni avisos.
 */
@Injectable()
export class CicloFacturacionCron implements OnModuleInit {
  constructor(
    private readonly zonas: ListarZonasCicloUseCase,
    private readonly generar: GenerarFacturasZonaUseCase,
    private readonly resumen: AvisarResumenGeneracionUseCase,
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
