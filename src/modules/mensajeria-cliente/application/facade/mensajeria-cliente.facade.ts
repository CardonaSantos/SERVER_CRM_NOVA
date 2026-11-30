import { Injectable } from '@nestjs/common';
import {
  EncolarComunicacionInput,
  EncolarComunicacionResult,
  EnviarAvisoInput,
  MensajeriaClienteFacadePort,
} from '../../public/mensajeria-cliente.facade.port';
import { EstadoComunicacionReadModel } from '../../domain/read-models/comunicacion.read-model';
import { normalizarTelefonos } from '../../domain/policies/telefono.policy';
import { DespacharComunicacionesUseCase } from '../use-cases/despachar-comunicaciones.use-case';
import { EncolarComunicacionUseCase } from '../use-cases/encolar-comunicacion.use-case';
import { EnviarPlantillaUseCase } from '../use-cases/enviar-plantilla.use-case';
import { ObtenerEstadoComunicacionUseCase } from '../use-cases/obtener-estado-comunicacion.use-case';

@Injectable()
export class MensajeriaClienteFacade implements MensajeriaClienteFacadePort {
  constructor(
    private readonly enviar: EnviarPlantillaUseCase,
    private readonly encolar: EncolarComunicacionUseCase,
    private readonly obtenerEstado: ObtenerEstadoComunicacionUseCase,
    private readonly despachar: DespacharComunicacionesUseCase,
  ) {}

  normalizarTelefonos(crudos: Array<string | null | undefined>): string[] {
    return normalizarTelefonos(crudos);
  }

  enviarPlantilla(
    input: EnviarAvisoInput,
  ): Promise<{ mensajeId: string | null }> {
    return this.enviar.execute(input);
  }

  encolarComunicacion(
    input: EncolarComunicacionInput,
  ): Promise<EncolarComunicacionResult> {
    return this.encolar.execute(input);
  }

  async enviarAhora(comunicacionId: number): Promise<void> {
    await this.despachar.execute({ continuar: () => true, comunicacionId });
  }

  obtenerEstadoComunicacion(
    claveIdempotencia: string,
  ): Promise<EstadoComunicacionReadModel | null> {
    return this.obtenerEstado.execute({ claveIdempotencia });
  }
}
