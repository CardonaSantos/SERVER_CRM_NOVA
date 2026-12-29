import { Inject, Injectable } from '@nestjs/common';

import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';

import { AccesoInternetNoEncontradoError } from '../../domain/errors/pppoe-acceso-internet.errors';
import {
  CLIENTE_ACCESO_INTERNET_REPOSITORY,
  ClienteAccesoInternetRepositoryPort,
} from '../../domain/ports/cliente-acceso-internet-repository.port';
import {
  AccesoInternetReadModel,
  aAccesoInternetReadModel,
} from '../../domain/read-models/acceso-internet.read-model';
import { CambiarPlanAccesoInternetInput } from '../../public/pppoe-acceso-internet.facade.port';

@Injectable()
export class CambiarPlanAccesoInternetUseCase {
  constructor(
    @Inject(CLIENTE_ACCESO_INTERNET_REPOSITORY)
    private readonly accesos: ClienteAccesoInternetRepositoryPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  async execute(
    input: CambiarPlanAccesoInternetInput,
  ): Promise<AccesoInternetReadModel> {
    const acceso = await this.accesos.findById(input.accesoInternetId);
    if (!acceso) throw new AccesoInternetNoEncontradoError();

    acceso.cambiarPlan(input.servicioInternetId, this.reloj.ahora());

    return aAccesoInternetReadModel(await this.accesos.update(acceso));
  }
}
