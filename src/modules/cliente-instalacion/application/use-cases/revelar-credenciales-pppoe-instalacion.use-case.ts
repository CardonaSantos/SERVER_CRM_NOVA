import { Inject, Injectable } from '@nestjs/common';
import {
  ConsultarCredencialesPppoeInstalacionResult,
  PPPOE_CLIENTE_CUENTA,
  PppoeClienteCuentaFacadePort,
} from 'src/modules/pppoe-cliente-cuenta/public/pppoe-cliente-cuenta.facade.port';
import {
  CLIENTE_INSTALACION_REPOSITORY,
  ClienteInstalacionRepositoryPort,
} from '../../domain/ports/cliente-instalacion-repository.port';
import { exigirAsignacionInstalacion } from '../services/exigir-asignacion-instalacion';

export type RevelarCredencialesPppoeInstalacionInput = {
  instalacionId: number;
  operadorId: number;
  /** Un técnico solo ve las de sus instalaciones; oficina, cualquiera. */
  soloSiEstaAsignado: boolean;
  operadorNombre?: string | null;
  ipOrigen?: string | null;
  userAgent?: string | null;
};

/** Descifra las credenciales PPPoE de la instalación; la consulta queda en la bitácora. */
@Injectable()
export class RevelarCredencialesPppoeInstalacionUseCase {
  constructor(
    @Inject(PPPOE_CLIENTE_CUENTA)
    private readonly cuentasPppoe: PppoeClienteCuentaFacadePort,

    @Inject(CLIENTE_INSTALACION_REPOSITORY)
    private readonly instalaciones: ClienteInstalacionRepositoryPort,
  ) {}

  async execute(
    input: RevelarCredencialesPppoeInstalacionInput,
  ): Promise<ConsultarCredencialesPppoeInstalacionResult> {
    if (input.soloSiEstaAsignado) {
      await exigirAsignacionInstalacion(
        this.instalaciones,
        input.instalacionId,
        input.operadorId,
        'Solo un técnico asignado a la instalación puede ver sus credenciales.',
      );
    }

    return this.cuentasPppoe.consultarCredencialesInstalacion({
      instalacionId: input.instalacionId,
      operadorId: input.operadorId,
      operadorNombre: input.operadorNombre ?? null,
      ipOrigen: input.ipOrigen ?? null,
      userAgent: input.userAgent ?? null,
    });
  }
}
