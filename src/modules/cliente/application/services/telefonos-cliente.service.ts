import { Inject, Injectable } from '@nestjs/common';
import { ClienteEntity } from '../../domain/entities/cliente.entity';
import { RelacionContactoCliente } from '../../domain/enums/relacion-contacto-cliente.enum';
import {
  CLIENTE_CONTACTO_REPOSITORY,
  ClienteContactoRepositoryPort,
  ContactoClienteReadModel,
} from '../../domain/ports/cliente-contacto-repository.port';
import {
  CLIENTE_REPOSITORY,
  ClienteRepositoryPort,
} from '../../domain/ports/cliente-repository.port';
import { datosDeContacto } from '../../domain/policies/contacto.policy';
import {
  claveTelefono,
  NOMBRE_REFERENCIA,
  NOMBRE_TITULAR,
  planificarPrincipal,
  planificarReferencia,
  separarTelefonos,
} from '../../domain/policies/telefonos-cliente.policy';

/**
 * Mantiene iguales los contactos del cliente y las columnas de la ficha
 * (`telefono` y la referencia), que siguen siendo las que lee el resto del
 * sistema. Se llama dentro de la unidad de trabajo del caso de uso.
 */
@Injectable()
export class TelefonosClienteService {
  constructor(
    @Inject(CLIENTE_REPOSITORY)
    private readonly clientes: ClienteRepositoryPort,
    @Inject(CLIENTE_CONTACTO_REPOSITORY)
    private readonly contactos: ClienteContactoRepositoryPort,
  ) {}

  /** Alta: el teléfono y la referencia de la ficha nacen como contactos. */
  async registrarDeFicha(cliente: ClienteEntity): Promise<void> {
    await this.asegurarPrincipal(cliente);
    await this.asegurarReferencia(cliente);
  }

  /** Pasa el teléfono de la ficha a contactos si el cliente no tiene principal. */
  async asegurarPrincipal(cliente: ClienteEntity): Promise<void> {
    const clienteId = cliente.id!;
    const existentes = await this.contactos.listar(clienteId);
    const plan = planificarPrincipal(
      cliente.toPrimitives().telefono,
      existentes,
    );

    if (plan.promover !== null) {
      await this.contactos.marcarPrincipal(plan.promover, true, true);
    }
    await this.contactos.crearVarios(clienteId, plan.crear);
  }

  /** La edición cambió el teléfono de la ficha. */
  async alCambiarTelefono(cliente: ClienteEntity): Promise<void> {
    const clienteId = cliente.id!;
    const existentes = await this.contactos.listar(clienteId);
    const principal = existentes.find((c) => c.esPrincipal);
    if (!principal) return this.asegurarPrincipal(cliente);

    const texto = cliente.toPrimitives().telefono;
    if (!texto) return this.contactos.eliminar(principal.id);

    const [primero, ...otros] = separarTelefonos(texto).numeros;
    await this.contactos.actualizar(principal.id, {
      ...datosDeContacto(principal),
      telefono: primero?.telefono ?? texto,
      nota: primero?.nota ?? principal.nota,
    });

    const anotados = new Set(existentes.map((c) => claveTelefono(c.telefono)));
    await this.contactos.crearVarios(
      clienteId,
      otros
        .filter(({ telefono }) => !anotados.has(claveTelefono(telefono)))
        .map(({ telefono, nota }) => ({
          nombre: NOMBRE_TITULAR,
          telefono,
          relacion: RelacionContactoCliente.TITULAR,
          whatsapp: true,
          nota,
          esPrincipal: false,
        })),
    );
  }

  /** La edición cambió la referencia de la ficha. */
  async alCambiarReferencia(cliente: ClienteEntity): Promise<void> {
    const actual = this.referenciaEn(await this.contactos.listar(cliente.id!));
    if (!actual) return this.asegurarReferencia(cliente);

    const { contactoReferenciaNombre, contactoReferenciaTelefono } =
      cliente.toPrimitives();
    if (!contactoReferenciaTelefono) {
      // El principal no se borra por quitar la referencia.
      if (!actual.esPrincipal) await this.contactos.eliminar(actual.id);
      return;
    }

    await this.contactos.actualizar(actual.id, {
      ...datosDeContacto(actual),
      nombre: contactoReferenciaNombre ?? NOMBRE_REFERENCIA,
      telefono: contactoReferenciaTelefono,
    });
  }

  /** El principal cambió desde contactos: la ficha lo copia. */
  async copiarPrincipal(
    cliente: ClienteEntity,
    telefono: string,
  ): Promise<void> {
    cliente.actualizarPerfil({ telefono });
    await this.clientes.update(cliente);
  }

  /** Cambió un contacto de referencia: la ficha copia el que quede. */
  async copiarReferencia(cliente: ClienteEntity): Promise<void> {
    const referencia = this.referenciaEn(
      await this.contactos.listar(cliente.id!),
    );
    cliente.actualizarPerfil({
      contactoReferenciaNombre: referencia?.nombre ?? null,
      contactoReferenciaTelefono: referencia?.telefono ?? null,
    });
    await this.clientes.update(cliente);
  }

  private referenciaEn(
    contactos: ContactoClienteReadModel[],
  ): ContactoClienteReadModel | undefined {
    return contactos.find(
      (c) => c.relacion === RelacionContactoCliente.REFERENCIA,
    );
  }

  private async asegurarReferencia(cliente: ClienteEntity): Promise<void> {
    const clienteId = cliente.id!;
    const props = cliente.toPrimitives();
    const { crear } = planificarReferencia(
      {
        telefono: props.telefono,
        referenciaNombre: props.contactoReferenciaNombre,
        referenciaTelefono: props.contactoReferenciaTelefono,
      },
      await this.contactos.listar(clienteId),
    );

    if (crear) await this.contactos.crearVarios(clienteId, [crear]);
  }
}
