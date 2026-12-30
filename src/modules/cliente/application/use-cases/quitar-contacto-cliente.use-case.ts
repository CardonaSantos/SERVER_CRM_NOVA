import { Inject, Injectable } from '@nestjs/common';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import { RelacionContactoCliente } from '../../domain/enums/relacion-contacto-cliente.enum';
import {
  ClienteContactoNoEncontradoError,
  ClienteContactoPrincipalError,
  ClienteEliminadoError,
  ClienteNoEncontradoError,
} from '../../domain/errors/cliente.errors';
import {
  CLIENTE_CONTACTO_REPOSITORY,
  ClienteContactoRepositoryPort,
} from '../../domain/ports/cliente-contacto-repository.port';
import {
  CLIENTE_REPOSITORY,
  ClienteRepositoryPort,
} from '../../domain/ports/cliente-repository.port';
import { TelefonosClienteService } from '../services/telefonos-cliente.service';

/** Borra el contacto: no guarda historia. El principal no se puede quitar. */
@Injectable()
export class QuitarContactoClienteUseCase {
  constructor(
    @Inject(CLIENTE_REPOSITORY)
    private readonly clientes: ClienteRepositoryPort,
    @Inject(CLIENTE_CONTACTO_REPOSITORY)
    private readonly contactos: ClienteContactoRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
    private readonly telefonos: TelefonosClienteService,
  ) {}

  execute(input: { clienteId: number; contactoId: number }): Promise<void> {
    return this.unidad.ejecutar(async () => {
      const cliente = await this.clientes.findById(input.clienteId);
      if (!cliente) throw new ClienteNoEncontradoError();
      if (cliente.isEliminado) throw new ClienteEliminadoError();

      await this.telefonos.registrarDeFicha(cliente);

      const actual = await this.contactos.findById(
        input.clienteId,
        input.contactoId,
      );
      if (!actual) throw new ClienteContactoNoEncontradoError();
      if (actual.esPrincipal) throw new ClienteContactoPrincipalError();

      await this.contactos.eliminar(input.contactoId);
      if (actual.relacion === RelacionContactoCliente.REFERENCIA) {
        await this.telefonos.copiarReferencia(cliente);
      }
    });
  }
}
