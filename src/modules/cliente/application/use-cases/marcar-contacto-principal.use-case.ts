import { Inject, Injectable } from '@nestjs/common';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import {
  ClienteContactoNoEncontradoError,
  ClienteEliminadoError,
  ClienteNoEncontradoError,
} from '../../domain/errors/cliente.errors';
import {
  CLIENTE_CONTACTO_REPOSITORY,
  ClienteContactoRepositoryPort,
  ContactoClienteReadModel,
} from '../../domain/ports/cliente-contacto-repository.port';
import {
  CLIENTE_REPOSITORY,
  ClienteRepositoryPort,
} from '../../domain/ports/cliente-repository.port';
import { TelefonosClienteService } from '../services/telefonos-cliente.service';

/**
 * Cambia el número principal: el nuevo queda recibiendo mensajes, el anterior
 * deja de recibirlos (se puede volver a encender) y la ficha copia el nuevo.
 */
@Injectable()
export class MarcarContactoPrincipalUseCase {
  constructor(
    @Inject(CLIENTE_REPOSITORY)
    private readonly clientes: ClienteRepositoryPort,
    @Inject(CLIENTE_CONTACTO_REPOSITORY)
    private readonly contactos: ClienteContactoRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
    private readonly telefonos: TelefonosClienteService,
  ) {}

  execute(input: {
    clienteId: number;
    contactoId: number;
  }): Promise<ContactoClienteReadModel[]> {
    return this.unidad.ejecutar(async () => {
      const cliente = await this.clientes.findById(input.clienteId);
      if (!cliente) throw new ClienteNoEncontradoError();
      if (cliente.isEliminado) throw new ClienteEliminadoError();

      // El número de la ficha queda guardado antes de reemplazarlo.
      await this.telefonos.registrarDeFicha(cliente);

      const nuevo = await this.contactos.findById(
        input.clienteId,
        input.contactoId,
      );
      if (!nuevo) throw new ClienteContactoNoEncontradoError();

      if (!nuevo.esPrincipal) {
        const anterior = (await this.contactos.listar(input.clienteId)).find(
          (c) => c.esPrincipal,
        );
        if (anterior) {
          await this.contactos.marcarPrincipal(anterior.id, false, false);
        }
        await this.contactos.marcarPrincipal(nuevo.id, true, true);
        await this.telefonos.copiarPrincipal(cliente, nuevo.telefono);
      }

      return this.contactos.listar(input.clienteId);
    });
  }
}
