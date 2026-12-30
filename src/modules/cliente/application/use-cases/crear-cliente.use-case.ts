import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import {
  ZONA_FACTURACION,
  ZonaFacturacionFacadePort,
} from '../../../zona-facturacion/public/zona-facturacion.facade.port';
import {
  FACTURACION,
  FacturacionFacadePort,
} from '../../../facturacion/public/facturacion.facade.port';
import {
  SERVICIO,
  ServicioFacadePort,
} from '../../../servicio/public/servicio.facade.port';
import {
  UBICACION,
  UbicacionFacadePort,
} from '../../../ubicacion/public/ubicacion.facade.port';
import { ClienteEntity } from '../../domain/entities/cliente.entity';
import { leerCoordenadas } from '../../domain/policies/coordenadas.policy';
import {
  CLIENTE_REPOSITORY,
  ClienteRepositoryPort,
  GuardarIpCliente,
} from '../../domain/ports/cliente-repository.port';
import {
  CLIENTE_CONTACTO_REPOSITORY,
  ClienteContactoRepositoryPort,
} from '../../domain/ports/cliente-contacto-repository.port';
import {
  DatosContactoCliente,
  MAX_CONTACTOS_CLIENTE,
  normalizarContacto,
} from '../../domain/policies/contacto.policy';
import { claveTelefono } from '../../domain/policies/telefonos-cliente.policy';
import { RelacionContactoCliente } from '../../domain/enums/relacion-contacto-cliente.enum';
import { TelefonosClienteService } from '../services/telefonos-cliente.service';
import {
  ClienteContactoPrincipalRepetidoError,
  ClienteContactosLimiteError,
} from '../../domain/errors/cliente.errors';
import { CrearClienteProps } from '../../domain/props/cliente.props';
import {
  CONTRATO_CLIENTE,
  ContratoClienteFacadePort,
  GuardarContratoFisicoInput,
} from '../../../contrato-cliente/public/contrato-cliente.facade.port';

export type CrearClienteInput = {
  cliente: CrearClienteProps & {
    empresaId: number;
    servicioInternetId: number;
    facturacionZonaId: number;
  };
  ip: GuardarIpCliente;
  coordenadas?: string[];
  servicioIds: number[];
  /** Sin número no se registra contrato. */
  contrato?: Omit<GuardarContratoFisicoInput, 'clienteId'> | null;
  /**
   * Contactos del cliente. El marcado como principal es su número propio y
   * reemplaza al teléfono de la ficha.
   */
  contactos?: (DatosContactoCliente & { esPrincipal?: boolean })[];
};

/**
 * Alta de un cliente con su IP, ubicación, servicios, contactos, primera factura y
 * contrato. Todo o nada.
 */
@Injectable()
export class CrearClienteUseCase {
  constructor(
    @Inject(CLIENTE_REPOSITORY)
    private readonly clientes: ClienteRepositoryPort,
    @Inject(FACTURACION)
    private readonly facturacion: FacturacionFacadePort,
    @Inject(CONTRATO_CLIENTE)
    private readonly contratos: ContratoClienteFacadePort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
    @Inject(ZONA_FACTURACION)
    private readonly zonas: ZonaFacturacionFacadePort,
    @Inject(SERVICIO)
    private readonly servicios: ServicioFacadePort,
    @Inject(UBICACION)
    private readonly ubicaciones: UbicacionFacadePort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
    @Inject(CLIENTE_CONTACTO_REPOSITORY)
    private readonly contactos: ClienteContactoRepositoryPort,
    private readonly telefonos: TelefonosClienteService,
  ) {}

  execute(input: CrearClienteInput): Promise<ClienteEntity> {
    const ahora = this.reloj.ahora();
    const { principal, adicionales } = this.separarContactos(input);
    const nuevo = ClienteEntity.create(
      principal
        ? { ...input.cliente, telefono: principal.telefono }
        : input.cliente,
      ahora,
    );

    return this.unidad.ejecutar(async () => {
      await this.zonas.verificarAsignable(input.cliente.facturacionZonaId);
      await this.servicios.verificarPlanAsignable({
        planId: input.cliente.servicioInternetId,
      });
      await this.servicios.verificarServiciosAsignables({
        servicioIds: input.servicioIds,
      });

      const { departamentoId, municipioId, sectorId } = nuevo.toPrimitives();
      await this.ubicaciones.verificarAsignacion({
        nueva: { departamentoId, municipioId, sectorId },
      });

      const cliente = await this.clientes.create(nuevo);
      const clienteId = cliente.id!;
      const props = cliente.toPrimitives();

      const coordenadas = leerCoordenadas(input.coordenadas);
      if (coordenadas) {
        await this.clientes.guardarUbicacion(
          clienteId,
          input.cliente.empresaId,
          coordenadas,
        );
      }

      // El principal y la referencia primero, para que sean los más antiguos.
      // Con un principal elegido, la ficha ya no crea otro «Titular».
      if (principal) {
        await this.contactos.crearVarios(clienteId, [principal]);
      }
      await this.telefonos.registrarDeFicha(cliente);
      await this.contactos.crearVarios(clienteId, adicionales);
      if (
        !input.cliente.contactoReferenciaTelefono &&
        adicionales.some(
          (c) => c.relacion === RelacionContactoCliente.REFERENCIA,
        )
      ) {
        await this.telefonos.copiarReferencia(cliente);
      }
      await this.clientes.guardarIp(clienteId, input.ip);
      await this.clientes.reemplazarServicios(
        clienteId,
        input.servicioIds,
        props.fechaInstalacion,
      );

      const { estadoCobranza } = await this.facturacion.generarPrimeraFactura({
        clienteId,
        empresaId: input.cliente.empresaId,
        nombre: props.nombre,
        apellidos: props.apellidos,
        zonaFacturacionId: input.cliente.facturacionZonaId,
        servicioInternetId: input.cliente.servicioInternetId,
        ahora,
      });
      cliente.registrarCobranzaInicial(estadoCobranza);
      const guardado = await this.clientes.update(cliente);

      if (input.contrato?.idContrato) {
        await this.contratos.guardarContratoFisico({
          ...input.contrato,
          clienteId,
        });
      }

      return guardado;
    });
  }

  private separarContactos(input: CrearClienteInput) {
    const anotados = (input.contactos ?? []).map(
      ({ esPrincipal = false, ...datos }) => ({
        ...normalizarContacto(datos),
        esPrincipal,
      }),
    );
    const [principal, otroPrincipal] = anotados.filter((c) => c.esPrincipal);
    const ficha = input.cliente.telefono?.trim();
    if (
      otroPrincipal ||
      (principal &&
        ficha &&
        claveTelefono(ficha) !== claveTelefono(principal.telefono))
    ) {
      throw new ClienteContactoPrincipalRepetidoError();
    }

    const adicionales = anotados.filter((c) => !c.esPrincipal);
    if (adicionales.length > MAX_CONTACTOS_CLIENTE) {
      throw new ClienteContactosLimiteError(MAX_CONTACTOS_CLIENTE);
    }
    return { principal, adicionales };
  }
}
