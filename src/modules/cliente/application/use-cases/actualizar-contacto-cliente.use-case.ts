import { Inject, Injectable } from '@nestjs/common';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import { RelacionContactoCliente } from '../../domain/enums/relacion-contacto-cliente.enum';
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
import {
  DatosContactoCliente,
  datosDeContacto,
  normalizarContacto,
} from '../../domain/policies/contacto.policy';
import { TelefonosClienteService } from '../services/telefonos-cliente.service';

export type ActualizarContactoClienteInput = {
  clienteId: number;
  contactoId: number;
  /** Lo que no llega no cambia; `nota: null` la quita. */
  cambios: Partial<DatosContactoCliente>;
};

@Injectable()
export class ActualizarContactoClienteUseCase {
  constructor(
    @Inject(CLIENTE_REPOSITORY)
    private readonly clientes: ClienteRepositoryPort,
    @Inject(CLIENTE_CONTACTO_REPOSITORY)
    private readonly contactos: ClienteContactoRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
    private readonly telefonos: TelefonosClienteService,
  ) {}

  execute(
    input: ActualizarContactoClienteInput,
  ): Promise<ContactoClienteReadModel> {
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

      const { telefono } = input.cambios;
      const conservarTelefono =
        telefono === undefined || telefono.trim() === actual.telefono;
      const guardado = await this.contactos.actualizar(
        input.contactoId,
        normalizarContacto(
          { ...datosDeContacto(actual), ...input.cambios },
          { conservarTelefono },
        ),
      );

      if (actual.esPrincipal && guardado.telefono !== actual.telefono) {
        await this.telefonos.copiarPrincipal(cliente, guardado.telefono);
      }

      const eraOEsReferencia = [actual.relacion, guardado.relacion].includes(
        RelacionContactoCliente.REFERENCIA,
      );
      const cambioLaReferencia =
        guardado.nombre !== actual.nombre ||
        guardado.telefono !== actual.telefono ||
        guardado.relacion !== actual.relacion;
      if (eraOEsReferencia && cambioLaReferencia) {
        await this.telefonos.copiarReferencia(cliente);
      }

      return guardado;
    });
  }
}
