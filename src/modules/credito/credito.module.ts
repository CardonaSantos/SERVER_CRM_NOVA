import { Module } from '@nestjs/common';

import { PrismaModule } from 'src/prisma/prisma.module';

import { CalificarClienteUseCase } from './application/use-cases/calificar-cliente.use-case';
import { ContarCreditosUseCase } from './application/use-cases/contar-creditos.use-case';
import { ListarCreditosUseCase } from './application/use-cases/listar-creditos.use-case';
import { ObtenerCreditoUseCase } from './application/use-cases/obtener-credito.use-case';
import { CALIFICACION_QUERY } from './domain/ports/calificacion-query.port';
import { CREDITO_QUERY } from './domain/ports/credito-query.port';
import { CalificacionPrismaQuery } from './infra/prisma/calificacion-prisma.query';
import { CreditoPrismaQuery } from './infra/prisma/credito-prisma.query';
import { CreditoController } from './presentation/http/credito.controller';

/**
 * Lado de lectura de los créditos: lista, contadores, detalle y calificación
 * del cliente. La escritura (crear, pagos, moras, expediente, plantillas)
 * sigue en `src/credito` mientras se refactoriza.
 */
@Module({
  imports: [PrismaModule],
  controllers: [CreditoController],
  providers: [
    ListarCreditosUseCase,
    ContarCreditosUseCase,
    ObtenerCreditoUseCase,
    CalificarClienteUseCase,
    { provide: CREDITO_QUERY, useClass: CreditoPrismaQuery },
    { provide: CALIFICACION_QUERY, useClass: CalificacionPrismaQuery },
  ],
})
export class CreditoModule {}
