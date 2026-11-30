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
import { AvisosOficinaPort } from '../../application/ports/avisos-oficina.port';

/** A todos menos el técnico (C29). */
@Injectable()
export class AvisosOficinaNotificacionAdapter implements AvisosOficinaPort {
  private readonly logger = new Logger(AvisosOficinaNotificacionAdapter.name);

  constructor(
    @Inject(NOTIFICACION)
    private readonly notificaciones: NotificacionFacadePort,
  ) {}

  async loteEjecutado(datos: {
    loteId: number;
    suspendidos: number;
    conProblema: number;
  }): Promise<void> {
    try {
      await this.notificaciones.notificar({
        titulo: 'Corte por mora',
        mensaje: `Lote de corte ${datos.loteId}: ${datos.suspendidos} suspendidos y ${datos.conProblema} con problema.`,
        categoria: CategoriaNotificacion.COBRANZA,
        severidad:
          datos.conProblema > 0
            ? SeveridadNotificacion.ALERTA
            : SeveridadNotificacion.INFO,
        referencia: { tipo: 'LoteCorte', id: datos.loteId },
        destino: { roles: ROLES_SIN_TECNICO },
      });
    } catch {
      this.logger.warn(`Sin aviso del lote ${datos.loteId} a la oficina`);
    }
  }
}
