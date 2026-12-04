import { Inject, Injectable } from '@nestjs/common';

import { ROLES_COBRANZA } from 'src/auth/roles/grupos-roles';
import {
  TIEMPO_REAL,
  TiempoRealPort,
} from 'src/common/tiempo-real/tiempo-real.port';

import { CobranzaEventosPort } from '../../application/ports/cobranza-eventos.port';

/** Datos: `{ casoId, clienteId }`. La pantalla vuelve a pedir el caso. */
export const EVENTO_CASO_CAMBIADO = 'cobranza:caso-cambiado';
/** Datos: `{ loteId }`. La pantalla vuelve a pedir el lote. */
export const EVENTO_LOTE_CAMBIADO = 'cobranza:lote-cambiado';

/** A quienes llevan la cobranza (C35). */
@Injectable()
export class CobranzaEventosWebsocketAdapter implements CobranzaEventosPort {
  constructor(
    @Inject(TIEMPO_REAL) private readonly tiempoReal: TiempoRealPort,
  ) {}

  casoCambiado(datos: { casoId: number; clienteId: number }): void {
    this.tiempoReal.emitir(
      EVENTO_CASO_CAMBIADO,
      { casoId: datos.casoId, clienteId: datos.clienteId },
      { roles: ROLES_COBRANZA },
    );
  }

  loteCambiado(datos: { loteId: number }): void {
    this.tiempoReal.emitir(
      EVENTO_LOTE_CAMBIADO,
      { loteId: datos.loteId },
      { roles: ROLES_COBRANZA },
    );
  }
}
