import { Inject, Injectable } from '@nestjs/common';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import {
  CLIENTE,
  ClienteFacadePort,
} from 'src/modules/cliente/public/cliente.facade.port';
import {
  PPPOE_ACCESO_INTERNET,
  PppoeAccesoInternetFacadePort,
} from 'src/modules/pppoe-acceso-internet/public/pppoe-acceso-internet.facade.port';
import { ClienteDesinstalacionEntity } from '../../domain/entities/cliente-desinstalacion.entity';
import {
  CLIENTE_DESINSTALACION_REPOSITORY,
  ClienteDesinstalacionRepositoryPort,
} from '../../domain/ports/cliente-desinstalacion-repository.port';

/**
 * Retira al cliente cuando su servicio se da de baja (sin importar el tipo de
 * desinstalación) y guarda en la misma transacción la que queda completada.
 */
@Injectable()
export class CerrarDesinstalacionService {
  constructor(
    @Inject(CLIENTE_DESINSTALACION_REPOSITORY)
    private readonly desinstalaciones: ClienteDesinstalacionRepositoryPort,
    @Inject(PPPOE_ACCESO_INTERNET)
    private readonly accesos: PppoeAccesoInternetFacadePort,
    @Inject(CLIENTE)
    private readonly clientes: ClienteFacadePort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
  ) {}

  guardarCompletada(
    desinstalacion: ClienteDesinstalacionEntity,
  ): Promise<ClienteDesinstalacionEntity> {
    return this.unidad.ejecutar(async () => {
      const guardada = await this.desinstalaciones.save(desinstalacion);
      await this.retirarCliente(
        guardada,
        guardada.toPrimitives().fechaFinalizacion!,
      );

      return guardada;
    });
  }

  /**
   * Deja al cliente DESINSTALADO en la fecha del corte, salvo que conserve otro
   * acceso vigente. Repetirlo conserva la primera fecha.
   */
  async retirarCliente(
    desinstalacion: ClienteDesinstalacionEntity,
    fecha: Date,
  ): Promise<void> {
    const props = desinstalacion.toPrimitives();

    const otro = await this.accesos.buscarOtroVigenteDelCliente(
      props.clienteId,
      props.accesoInternetId ?? null,
    );
    if (otro) return;

    await this.clientes.marcarDesinstalado({
      empresaId: props.empresaId,
      clienteId: props.clienteId,
      fecha,
      cambiadoPorId: props.ejecutadoPorId,
      motivo: props.motivo ?? null,
      descripcion: `Desinstalación ${props.id} (${props.tipo}): servicio dado de baja.`,
    });
  }
}
