import { Module } from '@nestjs/common';
import { MensajeriaClienteModule } from 'src/modules/mensajeria-cliente/mensajeria-cliente.module';
import { TareasProgramadasModule } from 'src/modules/tareas-programadas/tareas-programadas.module';
import { ZonaFacturacionModule } from 'src/modules/zona-facturacion/zona-facturacion.module';
import { PrismaModule } from 'src/prisma/prisma.module';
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
import { CobranzaEventosWebsocketAdapter } from './infra/websocket/cobranza-eventos-websocket.adapter';
import { CobranzaCron } from './presentation/cron/cobranza.cron';
import { CasoMoraController } from './presentation/http/caso-mora.controller';
import { LoteCorteController } from './presentation/http/lote-corte.controller';

/**
 * Cobranza y corte por mora (guía de cobranza): casos de mora con su aviso,
 * lotes de corte (simulados en solo lista) y sus etapas en la jornada. Nadie
 * depende de este módulo: no publica fachada.
 */
@Module({
  imports: [
    PrismaModule,
    TareasProgramadasModule,
    MensajeriaClienteModule,
    ZonaFacturacionModule,
  ],
  controllers: [CasoMoraController, LoteCorteController],
  providers: [
    // Casos de uso
    ListarZonasCobranzaUseCase,
    EvaluarMoraZonaUseCase,
    ArmarLoteCorteUseCase,
    CancelarCasoMoraUseCase,
    ListarCasosMoraUseCase,
    ObtenerCasoMoraUseCase,
    ListarLotesCorteUseCase,
    ObtenerLoteCorteUseCase,
    // Services
    ActualizarAvisosMoraService,
    // Etapas de la jornada
    CobranzaCron,
    // Adaptadores
    { provide: CASO_MORA_REPOSITORY, useClass: CasoMoraPrismaRepository },
    { provide: LOTE_CORTE_REPOSITORY, useClass: LoteCortePrismaRepository },
    { provide: CARTERA_MORA_QUERY, useClass: CarteraMoraPrismaQuery },
    { provide: COBRANZA_QUERY, useClass: CobranzaPrismaQuery },
    cobranzaConfigProvider,
    { provide: COBRANZA_EVENTOS, useClass: CobranzaEventosWebsocketAdapter },
  ],
})
export class CobranzaModule {}
