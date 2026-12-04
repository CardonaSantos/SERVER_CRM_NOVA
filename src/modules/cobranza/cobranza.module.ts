import { Module } from '@nestjs/common';
import { ContarCasosMoraUseCase } from './application/use-cases/contar-casos-mora.use-case';
import { ContarLotesCorteUseCase } from './application/use-cases/contar-lotes-corte.use-case';
import { AuthModule } from 'src/auth/auth.module';
import { MensajeriaClienteModule } from 'src/modules/mensajeria-cliente/mensajeria-cliente.module';
import { TareasProgramadasModule } from 'src/modules/tareas-programadas/tareas-programadas.module';
import { ZonaFacturacionModule } from 'src/modules/zona-facturacion/zona-facturacion.module';
import { NotificacionModule } from 'src/modules/notificacion/notificacion.module';
import { PppoeAutomatizacionModule } from 'src/modules/pppoe-automatizacion/pppoe-automatizacion.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { AVISOS_OFICINA } from './application/ports/avisos-oficina.port';
import { CancelarLoteService } from './application/services/cancelar-lote.service';
import { CortarRenglonService } from './application/services/cortar-renglon.service';
import { REAUTENTICACION_OPERADOR_COBRANZA } from './application/ports/reautenticacion-operador.port';
import { AprobarLoteCorteUseCase } from './application/use-cases/aprobar-lote-corte.use-case';
import { CancelarLoteCorteUseCase } from './application/use-cases/cancelar-lote-corte.use-case';
import { EjecutarLoteCorteUseCase } from './application/use-cases/ejecutar-lote-corte.use-case';
import { ExcluirRenglonCorteUseCase } from './application/use-cases/excluir-renglon-corte.use-case';
import { LiberarLotesCorteUseCase } from './application/use-cases/liberar-lotes-corte.use-case';
import { ListarLotesPorEjecutarUseCase } from './application/use-cases/listar-lotes-por-ejecutar.use-case';
import { ListarZonasConLotesAbiertosUseCase } from './application/use-cases/listar-zonas-con-lotes-abiertos.use-case';
import { ReintentarRenglonCorteUseCase } from './application/use-cases/reintentar-renglon-corte.use-case';
import { AvisosOficinaNotificacionAdapter } from './infra/notificacion/avisos-oficina-notificacion.adapter';
import { CorteCron } from './presentation/cron/corte.cron';
import { ReactivacionConfirmadaListener } from './presentation/eventos/reactivacion-confirmada.listener';
import { EncolarReactivacionUseCase } from './application/use-cases/encolar-reactivacion.use-case';
import { ReconciliarSuspendidosUseCase } from './application/use-cases/reconciliar-suspendidos.use-case';
import { COBRANZA_EVENTOS } from './application/ports/cobranza-eventos.port';
import { ActualizarAvisosMoraService } from './application/services/actualizar-avisos-mora.service';
import { ArmarLoteCorteUseCase } from './application/use-cases/armar-lote-corte.use-case';
import { CancelarCasoMoraUseCase } from './application/use-cases/cancelar-caso-mora.use-case';
import { EvaluarMoraZonaUseCase } from './application/use-cases/evaluar-mora-zona.use-case';
import { ListarCasosMoraUseCase } from './application/use-cases/listar-casos-mora.use-case';
import { ListarLotesCorteUseCase } from './application/use-cases/listar-lotes-corte.use-case';
import { ListarZonasCobranzaUseCase } from './application/use-cases/listar-zonas-cobranza.use-case';
import { ObtenerCasoMoraUseCase } from './application/use-cases/obtener-caso-mora.use-case';
import { ObtenerLoteCorteUseCase } from './application/use-cases/obtener-lote-corte.use-case';
import { CARTERA_MORA_QUERY } from './domain/ports/cartera-mora-query.port';
import { CASO_MORA_REPOSITORY } from './domain/ports/caso-mora-repository.port';
import { COBRANZA_QUERY } from './domain/ports/cobranza-query.port';
import { LOTE_CORTE_REPOSITORY } from './domain/ports/lote-corte-repository.port';
import { cobranzaConfigProvider } from './infra/config/cobranza-config.provider';
import { CarteraMoraPrismaQuery } from './infra/prisma/cartera-mora-prisma.query';
import { CasoMoraPrismaRepository } from './infra/prisma/caso-mora-prisma.repository';
import { CobranzaPrismaQuery } from './infra/prisma/cobranza-prisma.query';
import { LoteCortePrismaRepository } from './infra/prisma/lote-corte-prisma.repository';
import { ReautenticacionAuthAdapter } from './infra/auth/reautenticacion-auth.adapter';
import { CobranzaEventosWebsocketAdapter } from './infra/websocket/cobranza-eventos-websocket.adapter';
import { CobranzaCron } from './presentation/cron/cobranza.cron';
import { CasoMoraController } from './presentation/http/caso-mora.controller';
import { LoteCorteController } from './presentation/http/lote-corte.controller';

/**
 * Cobranza y corte por mora (guía de cobranza): casos de mora con su aviso,
 * lotes de corte (simulados en solo lista), su ejecución por PPPoE y sus
 * etapas en la jornada. Nadie depende de este módulo: no publica fachada.
 */
@Module({
  imports: [
    AuthModule,
    PrismaModule,
    TareasProgramadasModule,
    MensajeriaClienteModule,
    ZonaFacturacionModule,
    PppoeAutomatizacionModule,
    NotificacionModule,
  ],
  controllers: [CasoMoraController, LoteCorteController],
  providers: [
    // Casos de uso
    ListarZonasCobranzaUseCase,
    EvaluarMoraZonaUseCase,
    ArmarLoteCorteUseCase,
    CancelarCasoMoraUseCase,
    ListarCasosMoraUseCase,
    ContarCasosMoraUseCase,
    ContarLotesCorteUseCase,
    ObtenerCasoMoraUseCase,
    ListarLotesCorteUseCase,
    ObtenerLoteCorteUseCase,
    AprobarLoteCorteUseCase,
    CancelarLoteCorteUseCase,
    ExcluirRenglonCorteUseCase,
    ReintentarRenglonCorteUseCase,
    EjecutarLoteCorteUseCase,
    LiberarLotesCorteUseCase,
    ListarLotesPorEjecutarUseCase,
    ListarZonasConLotesAbiertosUseCase,
    ReconciliarSuspendidosUseCase,
    EncolarReactivacionUseCase,
    // Services
    ActualizarAvisosMoraService,
    CancelarLoteService,
    CortarRenglonService,
    // Etapas de la jornada y eventos
    CobranzaCron,
    CorteCron,
    ReactivacionConfirmadaListener,
    // Adaptadores
    { provide: CASO_MORA_REPOSITORY, useClass: CasoMoraPrismaRepository },
    { provide: LOTE_CORTE_REPOSITORY, useClass: LoteCortePrismaRepository },
    { provide: CARTERA_MORA_QUERY, useClass: CarteraMoraPrismaQuery },
    { provide: COBRANZA_QUERY, useClass: CobranzaPrismaQuery },
    cobranzaConfigProvider,
    { provide: AVISOS_OFICINA, useClass: AvisosOficinaNotificacionAdapter },
    { provide: COBRANZA_EVENTOS, useClass: CobranzaEventosWebsocketAdapter },
    {
      provide: REAUTENTICACION_OPERADOR_COBRANZA,
      useClass: ReautenticacionAuthAdapter,
    },
  ],
})
export class CobranzaModule {}
