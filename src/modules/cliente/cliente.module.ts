import { CambiarPlanClienteUseCase } from './application/use-cases/cambiar-plan-cliente.use-case';
import { Module } from '@nestjs/common';
import { VerifyCustomerModule } from 'src/credito/verify-customer/verify-customer.module';
import { PrismaModule } from 'src/prisma/prisma.module';
import { PppoeAccesoInternetModule } from '../pppoe-acceso-internet/pppoe-acceso-internet.module';
import { FacturacionModule } from '../facturacion/facturacion.module';
import { UbicacionModule } from '../ubicacion/ubicacion.module';
import { ZonaFacturacionModule } from '../zona-facturacion/zona-facturacion.module';
import { ServicioModule } from '../servicio/servicio.module';
import { ContratoClienteModule } from '../contrato-cliente/contrato-cliente.module';
import { ClienteFacade } from './application/facade/cliente.facade';
import { CLASIFICACION_CREDITO } from './application/ports/clasificacion-credito.port';
import { ActualizarClienteUseCase } from './application/use-cases/actualizar-cliente.use-case';
import { ActualizarContactoClienteUseCase } from './application/use-cases/actualizar-contacto-cliente.use-case';
import { AgregarContactoClienteUseCase } from './application/use-cases/agregar-contacto-cliente.use-case';
import { MarcarContactoPrincipalUseCase } from './application/use-cases/marcar-contacto-principal.use-case';
import { TelefonosClienteService } from './application/services/telefonos-cliente.service';
import { ListarContactosClienteUseCase } from './application/use-cases/listar-contactos-cliente.use-case';
import { QuitarContactoClienteUseCase } from './application/use-cases/quitar-contacto-cliente.use-case';
import { ActualizarIpClienteUseCase } from './application/use-cases/actualizar-ip-cliente.use-case';
import { CrearClienteUseCase } from './application/use-cases/crear-cliente.use-case';
import { EliminarClienteUseCase } from './application/use-cases/eliminar-cliente.use-case';
import { ExcluirClienteCorteUseCase } from './application/use-cases/excluir-cliente-corte.use-case';
import { ListarHistorialEstadoClienteUseCase } from './application/use-cases/listar-historial-estado-cliente.use-case';
import { QuitarExclusionCorteClienteUseCase } from './application/use-cases/quitar-exclusion-corte-cliente.use-case';
import { CLIENTE_CONTACTO_REPOSITORY } from './domain/ports/cliente-contacto-repository.port';
import { ClienteContactoPrismaRepository } from './infra/prisma/cliente-contacto-prisma.repository';
import { CLIENTE_HISTORIAL_QUERY } from './domain/ports/cliente-historial-query.port';
import { ClienteHistorialPrismaQuery } from './infra/prisma/cliente-historial-prisma.query';
import { MarcarClienteDesinstaladoUseCase } from './application/use-cases/marcar-cliente-desinstalado.use-case';
import { SincronizarEstadoOperativoClienteUseCase } from './application/use-cases/sincronizar-estado-operativo-cliente.use-case';
import { CLIENTE_FICHA_QUERY } from './domain/ports/cliente-ficha-query.port';
import { CLIENTE_LISTADO_QUERY } from './domain/ports/cliente-listado-query.port';
import { CLIENTE_REPOSITORY } from './domain/ports/cliente-repository.port';
import { ListarClientesCampaniaUseCase } from './application/use-cases/listar-clientes-campania.use-case';
import { ListarClientesRutaUseCase } from './application/use-cases/listar-clientes-ruta.use-case';
import { ListarClientesUseCase } from './application/use-cases/listar-clientes.use-case';
import { ListarOpcionesClienteUseCase } from './application/use-cases/listar-opciones-cliente.use-case';
import { ObtenerClienteEdicionUseCase } from './application/use-cases/obtener-cliente-edicion.use-case';
import { ObtenerDetalleClienteUseCase } from './application/use-cases/obtener-detalle-cliente.use-case';
import { ClasificacionCreditoVerificacionAdapter } from './infra/credito/clasificacion-credito-verificacion.adapter';
import { ClienteFichaPrismaQuery } from './infra/prisma/cliente-ficha-prisma.query';
import { ClienteListadoPrismaQuery } from './infra/prisma/cliente-listado-prisma.query';
import { ClientePrismaRepository } from './infra/prisma/cliente-prisma.repository';
import { ClienteRedController } from './presentation/http/cliente-red.controller';
import { ClienteController } from './presentation/http/cliente.controller';
import { CLIENTE } from './public/cliente.facade.port';

/**
 * Clientes de internet.
 *
 * API pública (`public/`): la fachada `CLIENTE` y sus tipos.
 */
@Module({
  imports: [
    PrismaModule,
    PppoeAccesoInternetModule,
    VerifyCustomerModule,
    ZonaFacturacionModule,
    FacturacionModule,
    ServicioModule,
    UbicacionModule,
    ContratoClienteModule,
  ],
  controllers: [ClienteController, ClienteRedController],
  providers: [
    // Casos de uso
    CrearClienteUseCase,
    ActualizarClienteUseCase,
    ActualizarIpClienteUseCase,
    EliminarClienteUseCase,
    ExcluirClienteCorteUseCase,
    QuitarExclusionCorteClienteUseCase,
    ListarHistorialEstadoClienteUseCase,
    ListarContactosClienteUseCase,
    AgregarContactoClienteUseCase,
    ActualizarContactoClienteUseCase,
    QuitarContactoClienteUseCase,
    MarcarContactoPrincipalUseCase,
    ListarClientesUseCase,
    ListarClientesRutaUseCase,
    ListarClientesCampaniaUseCase,
    ListarOpcionesClienteUseCase,
    ObtenerDetalleClienteUseCase,
    ObtenerClienteEdicionUseCase,
    SincronizarEstadoOperativoClienteUseCase,
    CambiarPlanClienteUseCase,
    MarcarClienteDesinstaladoUseCase,
    // Services
    TelefonosClienteService,
    // Fachada
    ClienteFacade,
    { provide: CLIENTE, useExisting: ClienteFacade },
    // Adaptadores
    { provide: CLIENTE_REPOSITORY, useClass: ClientePrismaRepository },
    {
      provide: CLIENTE_CONTACTO_REPOSITORY,
      useClass: ClienteContactoPrismaRepository,
    },
    { provide: CLIENTE_LISTADO_QUERY, useClass: ClienteListadoPrismaQuery },
    { provide: CLIENTE_FICHA_QUERY, useClass: ClienteFichaPrismaQuery },
    { provide: CLIENTE_HISTORIAL_QUERY, useClass: ClienteHistorialPrismaQuery },
    {
      provide: CLASIFICACION_CREDITO,
      useClass: ClasificacionCreditoVerificacionAdapter,
    },
  ],
  exports: [CLIENTE],
})
export class ClienteModule {}
