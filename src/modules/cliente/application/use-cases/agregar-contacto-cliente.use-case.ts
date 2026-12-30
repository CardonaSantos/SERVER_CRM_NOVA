import { Inject, Injectable } from '@nestjs/common';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import { RelacionContactoCliente } from '../../domain/enums/relacion-contacto-cliente.enum';
import {
  ClienteContactosLimiteError,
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
  MAX_CONTACTOS_CLIENTE,
  normalizarContacto,
} from '../../domain/policies/contacto.policy';
import { TelefonosClienteService } from '../services/telefonos-cliente.service';

export type AgregarContactoClienteInput = {
  clienteId: number;
  contacto: DatosContactoCliente;
};

/** Suma un contacto (hasta el límite por cliente). Un cliente eliminado no cambia. */
@Injectable()
export class AgregarContactoClienteUseCase {
  constructor(
    @Inject(CLIENTE_REPOSITORY)
    private readonly clientes: ClienteRepositoryPort,
    @Inject(CLIENTE_CONTACTO_REPOSITORY)
    private readonly contactos: ClienteContactoRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
    private readonly telefonos: TelefonosClienteService,
  ) {}

  async execute(
    input: AgregarContactoClienteInput,
  ): Promise<ContactoClienteReadModel> {
    const datos = normalizarContacto(input.contacto);

    return this.unidad.ejecutar(async () => {
      const cliente = await this.clientes.findById(input.clienteId);
      if (!cliente) throw new ClienteNoEncontradoError();
      if (cliente.isEliminado) throw new ClienteEliminadoError();

      // Antes de sumar otro, lo de la ficha pasa a contactos para no perderse.
      await this.telefonos.registrarDeFicha(cliente);

      if (
        (await this.contactos.contarAdicionales(input.clienteId)) >=
        MAX_CONTACTOS_CLIENTE
      ) {
        throw new ClienteContactosLimiteError(MAX_CONTACTOS_CLIENTE);
      }

      const creado = await this.contactos.crear(input.clienteId, datos);
      if (creado.relacion === RelacionContactoCliente.REFERENCIA) {
        await this.telefonos.copiarReferencia(cliente);
      }
      return creado;
    });
  }
}
