import { Module } from '@nestjs/common';

import { PrismaModule } from 'src/prisma/prisma.module';

import { AlmacenamientoMediaModule } from '../almacenamiento-media/almacenamiento-media.module';

import { CalificarClienteUseCase } from './application/use-cases/calificar-cliente.use-case';
import { EliminarExpedienteUseCase } from './application/use-cases/eliminar-expediente.use-case';
import { GuardarExpedienteUseCase } from './application/use-cases/guardar-expediente.use-case';
import { ObtenerExpedienteUseCase } from './application/use-cases/obtener-expediente.use-case';
import { SubirArchivosExpedienteUseCase } from './application/use-cases/subir-archivos-expediente.use-case';
import { EXPEDIENTE_ALMACEN } from './application/ports/expediente-almacen.port';
import {
  ActualizarPlantillaLegalUseCase,
  CambiarEstadoPlantillaLegalUseCase,
  CrearPlantillaLegalUseCase,
  ListarPlantillasLegalesUseCase,
  ListarVariablesDocumentoUseCase,
  ObtenerPlantillaLegalUseCase,
} from './application/use-cases/plantillas-legales.use-cases';
import {
  CrearContratoCreditoUseCase,
  EliminarContratoCreditoUseCase,
  GenerarDocumentoCreditoUseCase,
  ObtenerContratoCreditoUseCase,
} from './application/use-cases/documento-credito.use-cases';
import { EliminarPagoCreditoUseCase } from './application/use-cases/eliminar-pago-credito.use-case';
import { PagarMoraCreditoUseCase } from './application/use-cases/pagar-mora-credito.use-case';
import { RegistrarPagoCreditoUseCase } from './application/use-cases/registrar-pago-credito.use-case';
import { CrearCreditoUseCase } from './application/use-cases/crear-credito.use-case';
import { ContarCreditosUseCase } from './application/use-cases/contar-creditos.use-case';
import { ListarCreditosUseCase } from './application/use-cases/listar-creditos.use-case';
import { ObtenerCreditoUseCase } from './application/use-cases/obtener-credito.use-case';
import { CALIFICACION_QUERY } from './domain/ports/calificacion-query.port';
import { CREDITO_COBRO_REPOSITORY } from './domain/ports/credito-cobro-repository.port';
import { CREDITO_REPOSITORY } from './domain/ports/credito-repository.port';
import { EXPEDIENTE_REPOSITORY } from './domain/ports/expediente-repository.port';
import { CONTRATO_REPOSITORY } from './domain/ports/contrato-repository.port';
import { DOCUMENTO_CREDITO_QUERY } from './domain/ports/documento-credito-query.port';
import { PLANTILLA_LEGAL_REPOSITORY } from './domain/ports/plantilla-legal-repository.port';
import { CREDITO_QUERY } from './domain/ports/credito-query.port';
import { ExpedienteAlmacenAdapter } from './infra/almacenamiento/expediente-almacen.adapter';
import { ExpedientePrismaRepository } from './infra/prisma/expediente-prisma.repository';
import { ContratoPrismaRepository } from './infra/prisma/contrato-prisma.repository';
import { DocumentoCreditoPrismaQuery } from './infra/prisma/documento-credito-prisma.query';
import { PlantillaLegalPrismaRepository } from './infra/prisma/plantilla-legal-prisma.repository';
import { CalificacionPrismaQuery } from './infra/prisma/calificacion-prisma.query';
import { CreditoCobroPrismaRepository } from './infra/prisma/credito-cobro-prisma.repository';
import { CreditoPrismaRepository } from './infra/prisma/credito-prisma.repository';
import { CreditoPrismaQuery } from './infra/prisma/credito-prisma.query';
import { ContratoCreditoController } from './presentation/http/contrato-credito.controller';
import { PlantillaLegalController } from './presentation/http/plantilla-legal.controller';
import { ExpedienteCreditoController } from './presentation/http/expediente-credito.controller';
import { CreditoPagosController } from './presentation/http/credito-pagos.controller';
import { CreditoController } from './presentation/http/credito.controller';

/**
 * Créditos: lectura (lista, contadores, detalle, calificación), alta, cobros
 * (pagos y moras), expediente del cliente, plantillas legales y contrato.
 * En `src/credito` queda lo ya retirado (410), la calificación que usa el
 * módulo cliente y la tarea diaria de mora.
 */
@Module({
  imports: [PrismaModule, AlmacenamientoMediaModule],
  controllers: [
    CreditoController,
    CreditoPagosController,
    ExpedienteCreditoController,
    ContratoCreditoController,
    PlantillaLegalController,
  ],
  providers: [
    ListarCreditosUseCase,
    ContarCreditosUseCase,
    ObtenerCreditoUseCase,
    CalificarClienteUseCase,
    CrearCreditoUseCase,
    ListarPlantillasLegalesUseCase,
    ObtenerPlantillaLegalUseCase,
    CrearPlantillaLegalUseCase,
    ActualizarPlantillaLegalUseCase,
    CambiarEstadoPlantillaLegalUseCase,
    ListarVariablesDocumentoUseCase,
    GenerarDocumentoCreditoUseCase,
    ObtenerContratoCreditoUseCase,
    CrearContratoCreditoUseCase,
    EliminarContratoCreditoUseCase,
    {
      provide: PLANTILLA_LEGAL_REPOSITORY,
      useClass: PlantillaLegalPrismaRepository,
    },
    { provide: CONTRATO_REPOSITORY, useClass: ContratoPrismaRepository },
    {
      provide: DOCUMENTO_CREDITO_QUERY,
      useClass: DocumentoCreditoPrismaQuery,
    },
    ObtenerExpedienteUseCase,
    GuardarExpedienteUseCase,
    SubirArchivosExpedienteUseCase,
    EliminarExpedienteUseCase,
    { provide: EXPEDIENTE_REPOSITORY, useClass: ExpedientePrismaRepository },
    { provide: EXPEDIENTE_ALMACEN, useClass: ExpedienteAlmacenAdapter },
    { provide: CREDITO_REPOSITORY, useClass: CreditoPrismaRepository },
    RegistrarPagoCreditoUseCase,
    EliminarPagoCreditoUseCase,
    PagarMoraCreditoUseCase,
    {
      provide: CREDITO_COBRO_REPOSITORY,
      useClass: CreditoCobroPrismaRepository,
    },
    { provide: CREDITO_QUERY, useClass: CreditoPrismaQuery },
    { provide: CALIFICACION_QUERY, useClass: CalificacionPrismaQuery },
  ],
})
export class CreditoModule {}
