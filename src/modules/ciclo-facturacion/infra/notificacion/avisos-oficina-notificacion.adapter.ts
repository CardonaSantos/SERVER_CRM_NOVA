import { Inject, Injectable, Logger } from '@nestjs/common';
import { ROLES_SIN_TECNICO } from 'src/auth/roles/grupos-roles';
import {
  NOTIFICACION,
  NotificacionFacadePort,
} from 'src/modules/notificacion/public/notificacion.facade.port';
import {
  CategoriaNotificacion,
  SeveridadNotificacion,
} from 'src/modules/notificacion/public/notificacion.types';
import {
  AvisosOficinaPort,
  TotalesGeneracion,
} from '../../application/ports/avisos-oficina.port';

/** A todos menos el técnico, como los avisos anteriores. */
@Injectable()
export class AvisosOficinaNotificacionAdapter implements AvisosOficinaPort {
  private readonly logger = new Logger(AvisosOficinaNotificacionAdapter.name);

  constructor(
    @Inject(NOTIFICACION)
    private readonly notificaciones: NotificacionFacadePort,
  ) {}

  async generacion(
    fechaOperativa: string,
    t: TotalesGeneracion,
  ): Promise<void> {
    const lineas = [
      `Zonas trabajadas: ${t.zonas}`,
      `Clientes revisados: ${t.clientes}`,
      `Facturas generadas: ${t.emitidas}`,
      `Ya tenían la factura: ${t.yaEmitidas}`,
      `Pagadas por adelantado: ${t.pagadasPorAdelantado}`,
      `Ya no se facturan: ${t.noFacturables}`,
      `Avisos en cola: ${t.avisosEncolados}`,
      `Errores: ${t.errores}`,
    ];
    if (t.sinPlantilla) {
      lineas.push('Falta la plantilla del aviso de generación: no se avisó.');
    }
    try {
      await this.notificaciones.notificar({
        titulo: 'Generación de facturas',
        mensaje: `Generación del ${fechaOperativa}:\n${lineas.join('\n')}`,
        categoria: CategoriaNotificacion.FACTURACION,
        severidad:
          t.errores > 0 || t.sinPlantilla
            ? SeveridadNotificacion.ALERTA
            : SeveridadNotificacion.INFO,
        subtipo: 'JORNADA',
        destino: { roles: ROLES_SIN_TECNICO },
      });
    } catch {
      this.logger.warn(`Sin resumen de la generación del ${fechaOperativa}`);
    }
  }
}
