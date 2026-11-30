import { Module } from '@nestjs/common';
import { FacturacionModule } from 'src/modules/facturacion/facturacion.module';
import { MensajeriaClienteModule } from 'src/modules/mensajeria-cliente/mensajeria-cliente.module';
import { NotificacionModule } from 'src/modules/notificacion/notificacion.module';
import { TareasProgramadasModule } from 'src/modules/tareas-programadas/tareas-programadas.module';
import { ZonaFacturacionModule } from 'src/modules/zona-facturacion/zona-facturacion.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { AVISOS_OFICINA } from './application/ports/avisos-oficina.port';
import { AvisarResumenAvisosUseCase } from './application/use-cases/avisar-resumen-avisos.use-case';
import { EncolarAvisosZonaUseCase } from './application/use-cases/encolar-avisos-zona.use-case';
import { AvisarResumenGeneracionUseCase } from './application/use-cases/avisar-resumen-generacion.use-case';
import { GenerarFacturasZonaUseCase } from './application/use-cases/generar-facturas-zona.use-case';
import { ListarZonasCicloUseCase } from './application/use-cases/listar-zonas-ciclo.use-case';
import { CARTERA_CICLO_QUERY } from './domain/ports/cartera-ciclo-query.port';
import { cicloFacturacionConfigProvider } from './infra/config/ciclo-facturacion-config.provider';
import { AvisosOficinaNotificacionAdapter } from './infra/notificacion/avisos-oficina-notificacion.adapter';
import { CarteraCicloPrismaQuery } from './infra/prisma/cartera-ciclo-prisma.query';
import { CicloFacturacionCron } from './presentation/cron/ciclo-facturacion.cron';

/**
 * Ciclo mensual de facturación en la jornada (guía de cobranza §4.2):
 * genera las facturas por la fachada de facturación y deja el aviso de
 * generación, los recordatorios y el aviso de día de pago en la cola de
 * comunicaciones. Sin rutas; nadie depende de este módulo.
 */
@Module({
  imports: [
    PrismaModule,
    TareasProgramadasModule,
    FacturacionModule,
    ZonaFacturacionModule,
    MensajeriaClienteModule,
    NotificacionModule,
  ],
  providers: [
    // Casos de uso
    ListarZonasCicloUseCase,
    GenerarFacturasZonaUseCase,
    AvisarResumenGeneracionUseCase,
    EncolarAvisosZonaUseCase,
    AvisarResumenAvisosUseCase,
    // Etapas de la jornada
    CicloFacturacionCron,
    // Adaptadores
    { provide: CARTERA_CICLO_QUERY, useClass: CarteraCicloPrismaQuery },
    cicloFacturacionConfigProvider,
    { provide: AVISOS_OFICINA, useClass: AvisosOficinaNotificacionAdapter },
  ],
})
export class CicloFacturacionModule {}
