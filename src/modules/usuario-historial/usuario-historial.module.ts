import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { HISTORIAL_HOJA } from './application/ports/historial-hoja.port';
import { ExportarHistorialUsuarioUseCase } from './application/use-cases/exportar-historial-usuario.use-case';
import { ListarHistorialUsuarioUseCase } from './application/use-cases/listar-historial-usuario.use-case';
import { ObtenerResumenHistorialUseCase } from './application/use-cases/obtener-resumen-historial.use-case';
import { HISTORIAL_QUERY } from './domain/ports/historial-query.port';
import { HistorialCampoPrismaQuery } from './infra/prisma/historial-campo-prisma.query';
import { HistorialCobrosPrismaQuery } from './infra/prisma/historial-cobros-prisma.query';
import { HistorialPrismaQuery } from './infra/prisma/historial-prisma.query';
import { HistorialTicketsPrismaQuery } from './infra/prisma/historial-tickets-prisma.query';
import { HistorialHojaXlsxAdapter } from './infra/xlsx/historial-hoja-xlsx.adapter';
import { UsuarioHistorialController } from './presentation/http/usuario-historial.controller';

/** Historial de cada usuario. Solo lectura: no publica fachada. */
@Module({
  imports: [PrismaModule],
  controllers: [UsuarioHistorialController],
  providers: [
    // Casos de uso
    ObtenerResumenHistorialUseCase,
    ListarHistorialUsuarioUseCase,
    ExportarHistorialUsuarioUseCase,
    // Adaptadores
    HistorialTicketsPrismaQuery,
    HistorialCobrosPrismaQuery,
    HistorialCampoPrismaQuery,
    { provide: HISTORIAL_QUERY, useClass: HistorialPrismaQuery },
    { provide: HISTORIAL_HOJA, useClass: HistorialHojaXlsxAdapter },
  ],
})
export class UsuarioHistorialModule {}
