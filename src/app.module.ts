import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { EmpresaModule } from './modules/empresa/empresa.module';
import { ClienteModule } from './modules/cliente/cliente.module';
import { ServicioModule } from './modules/servicio/servicio.module';
import { ZonaFacturacionModule } from './modules/zona-facturacion/zona-facturacion.module';
import { FacturacionModule } from './modules/facturacion/facturacion.module';
import { TicketSoporteModule } from './modules/ticket-soporte/ticket-soporte.module';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { authThrottlerOptions } from './auth/throttling/auth-throttling';
import { PasswordModule } from './auth/password/password.module';
import { SesionesModule } from './auth/sesiones/sesiones.module';
import { ValidacionModule } from './common/validacion/validacion.module';
import { ExcepcionesModule } from './common/excepciones/excepciones.module';
import { RelojModule } from './common/reloj/reloj.module';
import { TransaccionModule } from './common/transaccion/transaccion.module';
import { ZonaFacturacionCronModule } from './zona-facturacion-cron/zona-facturacion-cron.module';
import { RutaCobroModule } from './modules/ruta-cobro/ruta-cobro.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { UbicacionModule } from './modules/ubicacion/ubicacion.module';
import { ContratoClienteModule } from './modules/contrato-cliente/contrato-cliente.module';
import { MikroTikModule } from './mikro-tik/mikro-tik.module';
import { TicketSoporteMetricaModule } from './modules/ticket-soporte-metrica/ticket-soporte-metrica.module';
import { ReportsModule } from './modules/reports/reports.module';
import { AlmacenamientoMediaModule } from './modules/almacenamiento-media/almacenamiento-media.module';
import { NotificacionModule } from './modules/notificacion/notificacion.module';
import { MensajeriaClienteModule } from './modules/mensajeria-cliente/mensajeria-cliente.module';
import { TiempoRealModule } from './common/tiempo-real/tiempo-real.module';
import { CreditoModule } from './credito/credito.module';
import { CuotasPagoModule } from './credito/cuotas-pago/cuotas-pago.module';
import { GenerateReportsModule } from './generate-reports/generate-reports.module';
import { ClienteInstalacionModule } from './modules/cliente-instalacion/cliente-instalacion.module';
import { ClienteDesinstalacionModule } from './modules/cliente-desinstalacion/cliente-desinstalacion.module';
import { PppoeAccesoInternetModule } from './modules/pppoe-acceso-internet/pppoe-acceso-internet.module';
import { PppoePerfilHomologacionModule } from './modules/pppoe-perfil-homologacion/pppoe-perfil-homologacion.module';
import { PppoeClienteCuentaModule } from './modules/pppoe-cliente-cuenta/pppoe-cliente-cuenta.module';
import { PppoeCredentialsModule } from './modules/pppoe-credentials/pppoe-credentials.module';
import { PppoeAuditoriaModule } from './modules/pppoe-auditoria/pppoe-auditoria.module';
import { PppoeAutomatizacionModule } from './modules/pppoe-automatizacion/pppoe-automatizacion.module';
import { PppoeOperacionModule } from './modules/pppoe-operacion/pppoe-operacion.module';
import { MikrotikSshModule } from './modules/mikrotik-ssh/mikrotik-ssh.module';
import { MikrotikRouterCredentialsModule } from './modules/mikrotik-router-credentials/mikrotik-router-credentials.module';
import { TicketSoporteConformidadModule } from './modules/ticket-soporte-conformidad/ticket-soporte-conformidad.module';
import { ExcelReportsModule } from './modules/excel-reports/excel-reports.module';
import { RealTimeLocationModule } from './modules/real-time-location/real-time-location.module';
import { UsuarioModule } from './modules/usuario/usuario.module';
import { TareasProgramadasModule } from './modules/tareas-programadas/tareas-programadas.module';
import { CobranzaModule } from './modules/cobranza/cobranza.module';
import { CicloFacturacionModule } from './modules/ciclo-facturacion/ciclo-facturacion.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // Hace que ConfigService esté disponible en toda la aplicación
    }),
    AuthModule,
    PrismaModule,
    EmpresaModule,
    ClienteModule,
    ServicioModule,
    ZonaFacturacionModule,
    FacturacionModule,
    TicketSoporteModule,
    //PARA EL CRON
    ScheduleModule.forRoot(),
    // Solo se aplica donde se usa LimitarIntentos*; no es un guard global.
    ThrottlerModule.forRoot(authThrottlerOptions),
    // Global: hash/verificación de contraseñas (scrypt + bcrypt heredado).
    PasswordModule,
    // Global: sesiones y bitácora de auth (JwtAuthGuard y gateway WS).
    SesionesModule,
    // ValidationPipe global (VALIDACION_MODO: observacion | estricto).
    ValidacionModule,
    // Filtro global: los 500 nunca exponen stack ni detalle interno.
    ExcepcionesModule,
    // Global: puerto RELOJ (hora y fecha de negocio en America/Guatemala).
    RelojModule,
    TransaccionModule,
    TareasProgramadasModule,
    // Global: puerto TIEMPO_REAL (Socket.IO en /ws).
    TiempoRealModule,
    // TerminusModule,
    ZonaFacturacionCronModule,
    RutaCobroModule,
    DashboardModule,
    UbicacionModule,
    ContratoClienteModule,
    MikroTikModule,
    TicketSoporteMetricaModule,
    ReportsModule,
    AlmacenamientoMediaModule,
    NotificacionModule,
    MensajeriaClienteModule,
    CobranzaModule,
    CicloFacturacionModule,
    CreditoModule,
    CuotasPagoModule,
    GenerateReportsModule,

    ClienteInstalacionModule,
    ClienteDesinstalacionModule,
    PppoeAccesoInternetModule,
    PppoePerfilHomologacionModule,
    PppoeClienteCuentaModule,
    PppoeCredentialsModule,
    PppoeAuditoriaModule,
    PppoeAutomatizacionModule,
    PppoeOperacionModule,
    MikrotikSshModule,
    MikrotikRouterCredentialsModule,
    TicketSoporteConformidadModule,
    ExcelReportsModule,
    RealTimeLocationModule,
    UsuarioModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
