import { Inject, Injectable } from '@nestjs/common';
import {
  PPPOE_ACCESO_INTERNET,
  PppoeAccesoInternetFacadePort,
} from 'src/modules/pppoe-acceso-internet/public/pppoe-acceso-internet.facade.port';
import {
  PPPOE_CLIENTE_CUENTA,
  PppoeClienteCuentaFacadePort,
} from 'src/modules/pppoe-cliente-cuenta/public/pppoe-cliente-cuenta.facade.port';
import { ClienteDesinstalacionEntity } from '../../domain/entities/cliente-desinstalacion.entity';
import { ClienteDesinstalacionEstadoInvalidoError } from '../../domain/errors/cliente-desinstalacion.errors';
import {
  estadoDeBaja,
  EstadoDeBaja,
} from '../../domain/policies/baja-desinstalacion.policy';

/** Si el servicio de una desinstalación ya se cortó de verdad. */
@Injectable()
export class ConsultarBajaDesinstalacionService {
  constructor(
    @Inject(PPPOE_ACCESO_INTERNET)
    private readonly accesos: PppoeAccesoInternetFacadePort,
    @Inject(PPPOE_CLIENTE_CUENTA)
    private readonly cuentas: PppoeClienteCuentaFacadePort,
  ) {}

  async consultar(
    desinstalacion: ClienteDesinstalacionEntity,
  ): Promise<EstadoDeBaja> {
    const { accesoInternetId, clienteId } = desinstalacion.toPrimitives();
    if (accesoInternetId === null || accesoInternetId === undefined) {
      return estadoDeBaja(null, null);
    }

    const acceso = await this.accesos.buscarDelCliente({
      accesoInternetId,
      clienteId,
    });
    const cuenta = await this.cuentas.buscarPorAccesoInternet(accesoInternetId);

    return estadoDeBaja(acceso?.estado, cuenta?.estado);
  }

  /** Con el servicio ya cortado no se puede anular ni dar por fallida. */
  async exigirSinBajaConfirmada(
    desinstalacion: ClienteDesinstalacionEntity,
  ): Promise<void> {
    if (!desinstalacion.isEnProceso) return;

    if ((await this.consultar(desinstalacion)).confirmada) {
      throw new ClienteDesinstalacionEstadoInvalidoError(
        'El servicio ya se dio de baja: complete la desinstalación e indique si se recuperó el equipo.',
      );
    }
  }
}
