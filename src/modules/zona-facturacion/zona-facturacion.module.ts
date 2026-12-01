import { Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { ZonaFacturacionFacade } from './application/facade/zona-facturacion.facade';
import { REAUTENTICACION_OPERADOR_ZONA_FACTURACION } from './application/ports/reautenticacion-operador.port';
import { ConfigurarCorteZonaFacturacionUseCase } from './application/use-cases/configurar-corte-zona-facturacion.use-case';
import { ListarCiclosFacturacionUseCase } from './application/use-cases/listar-ciclos-facturacion.use-case';
import { ListarConfiguracionesCorteUseCase } from './application/use-cases/listar-configuraciones-corte.use-case';
import { ActualizarZonaFacturacionUseCase } from './application/use-cases/actualizar-zona-facturacion.use-case';
import { CrearZonaFacturacionUseCase } from './application/use-cases/crear-zona-facturacion.use-case';
import { EliminarZonaFacturacionUseCase } from './application/use-cases/eliminar-zona-facturacion.use-case';
import { ListarOpcionesZonaFacturacionUseCase } from './application/use-cases/listar-opciones-zona-facturacion.use-case';
import { ListarZonasFacturacionUseCase } from './application/use-cases/listar-zonas-facturacion.use-case';
import { ObtenerZonaFacturacionUseCase } from './application/use-cases/obtener-zona-facturacion.use-case';
import { VerificarZonaFacturacionAsignableUseCase } from './application/use-cases/verificar-zona-facturacion-asignable.use-case';
import { ZONA_FACTURACION_QUERY } from './domain/ports/zona-facturacion-query.port';
import { ZONA_FACTURACION_REPOSITORY } from './domain/ports/zona-facturacion-repository.port';
import { ReautenticacionAuthAdapter } from './infra/auth/reautenticacion-auth.adapter';
import { zonaFacturacionConfigProvider } from './infra/config/zona-facturacion-config.provider';
import { ZonaFacturacionPrismaQuery } from './infra/prisma/zona-facturacion-prisma.query';
import { ZonaFacturacionPrismaRepository } from './infra/prisma/zona-facturacion-prisma.repository';
import { ZonaFacturacionController } from './presentation/http/zona-facturacion.controller';
import { ZONA_FACTURACION } from './public/zona-facturacion.facade.port';

/**
 * Zonas de facturación: días del ciclo, avisos y configuración del corte por
 * mora de cada grupo de clientes.
 *
 * API pública (`public/`): la fachada `ZONA_FACTURACION`.
 */
@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [ZonaFacturacionController],
  providers: [
    // Casos de uso
    CrearZonaFacturacionUseCase,
    ActualizarZonaFacturacionUseCase,
    EliminarZonaFacturacionUseCase,
    ListarZonasFacturacionUseCase,
    ObtenerZonaFacturacionUseCase,
    ListarOpcionesZonaFacturacionUseCase,
    VerificarZonaFacturacionAsignableUseCase,
    ConfigurarCorteZonaFacturacionUseCase,
    ListarConfiguracionesCorteUseCase,
    ListarCiclosFacturacionUseCase,
    // Fachada
    ZonaFacturacionFacade,
    { provide: ZONA_FACTURACION, useExisting: ZonaFacturacionFacade },
    // Adaptadores
    {
      provide: ZONA_FACTURACION_REPOSITORY,
      useClass: ZonaFacturacionPrismaRepository,
    },
    { provide: ZONA_FACTURACION_QUERY, useClass: ZonaFacturacionPrismaQuery },
    zonaFacturacionConfigProvider,
    {
      provide: REAUTENTICACION_OPERADOR_ZONA_FACTURACION,
      useClass: ReautenticacionAuthAdapter,
    },
  ],
  exports: [ZONA_FACTURACION],
})
export class ZonaFacturacionModule {}
