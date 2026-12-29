import { CambiarPlanAccesoInternetUseCase } from '../use-cases/cambiar-plan-acceso-internet.use-case';
import type { CambiarPlanAccesoInternetInput } from '../../public/pppoe-acceso-internet.facade.port';
import { Injectable } from '@nestjs/common';

import { AccesoInternetReadModel } from '../../domain/read-models/acceso-internet.read-model';
import {
  CambiarEstadoAccesoInternetInput,
  CrearAccesoInternetInput,
  PppoeAccesoInternetFacadePort,
  RegistrarAccesoInternetAdoptadoInput,
} from '../../public/pppoe-acceso-internet.facade.port';
import { BuscarAccesoInternetUseCase } from '../use-cases/buscar-acceso-internet.use-case';
import { CambiarEstadoAccesoInternetUseCase } from '../use-cases/cambiar-estado-acceso-internet.use-case';
import { CrearAccesoInternetUseCase } from '../use-cases/crear-acceso-internet.use-case';
import { RegistrarAccesoInternetAdoptadoUseCase } from '../use-cases/registrar-acceso-internet-adoptado.use-case';

@Injectable()
export class PppoeAccesoInternetFacade
  implements PppoeAccesoInternetFacadePort
{
  constructor(
    private readonly buscar: BuscarAccesoInternetUseCase,
    private readonly crearAcceso: CrearAccesoInternetUseCase,
    private readonly cambiarEstadoAcceso: CambiarEstadoAccesoInternetUseCase,
    private readonly registrarAccesoAdoptado: RegistrarAccesoInternetAdoptadoUseCase,
    private readonly cambiarPlanAcceso: CambiarPlanAccesoInternetUseCase,
  ) {}

  cambiarPlan(
    input: CambiarPlanAccesoInternetInput,
  ): Promise<AccesoInternetReadModel> {
    return this.cambiarPlanAcceso.execute(input);
  }

  registrarAdoptado(
    input: RegistrarAccesoInternetAdoptadoInput,
  ): Promise<AccesoInternetReadModel> {
    return this.registrarAccesoAdoptado.execute(input);
  }

  buscarPorId(
    accesoInternetId: number,
  ): Promise<AccesoInternetReadModel | null> {
    return this.buscar.execute({ por: 'ID', accesoInternetId });
  }

  buscarDelCliente(params: {
    accesoInternetId: number;
    clienteId: number;
  }): Promise<AccesoInternetReadModel | null> {
    return this.buscar.execute({ por: 'CLIENTE', ...params });
  }

  buscarPppoeVigenteDelCliente(
    clienteId: number,
  ): Promise<AccesoInternetReadModel | null> {
    return this.buscar.execute({ por: 'PPPOE_VIGENTE', clienteId });
  }

  buscarOtroVigenteDelCliente(
    clienteId: number,
    exceptoAccesoId: number | null,
  ): Promise<AccesoInternetReadModel | null> {
    return this.buscar.execute({
      por: 'OTRO_VIGENTE',
      clienteId,
      exceptoAccesoId,
    });
  }

  crear(input: CrearAccesoInternetInput): Promise<AccesoInternetReadModel> {
    return this.crearAcceso.execute(input);
  }

  cambiarEstado(
    input: CambiarEstadoAccesoInternetInput,
  ): Promise<AccesoInternetReadModel> {
    return this.cambiarEstadoAcceso.execute(input);
  }
}
