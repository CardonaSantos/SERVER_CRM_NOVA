import { ClienteContactoPrincipalRepetidoError } from '../../domain/errors/cliente.errors';
import { RelojFijo } from 'src/common/reloj/reloj-fijo';
import { UnidadDeTrabajoEnMemoria } from 'src/common/transaccion/unidad-de-trabajo-en-memoria';
import { ZonaFacturacionFacadePort } from '../../../zona-facturacion/public/zona-facturacion.facade.port';
import { FacturacionFacadePort } from '../../../facturacion/public/facturacion.facade.port';
import { ServicioFacadePort } from '../../../servicio/public/servicio.facade.port';
import { UbicacionFacadePort } from '../../../ubicacion/public/ubicacion.facade.port';
import { EstadoCobranzaCliente } from '../../domain/enums/estado-cobranza-cliente.enum';
import { EstadoOperativoCliente } from '../../domain/enums/estado-operativo-cliente.enum';
import { EstadoServicioMikrotik } from '../../domain/enums/estado-servicio-mikrotik.enum';
import { TipoCambioCliente } from '../../domain/enums/tipo-cambio-cliente.enum';
import { PppoeAccesoInternetFacadePort } from '../../../pppoe-acceso-internet/public/pppoe-acceso-internet.facade.port';
import { EstadoAccesoInternet } from '../../../pppoe-acceso-internet/public/pppoe-acceso-internet.types';
import { RelacionContactoCliente } from '../../domain/enums/relacion-contacto-cliente.enum';
import { MAX_CONTACTOS_CLIENTE } from '../../domain/policies/contacto.policy';
import {
  ClienteContactosLimiteError,
  ClienteEliminadoError,
  ClienteEstadoDependePppoeError,
  ClientePlanDependePppoeError,
  ClienteNoEncontradoError,
} from '../../domain/errors/cliente.errors';
import { ClienteContactoRepositoryFake } from '../../test/fakes/cliente-contacto-repository.fake';
import { ClienteRepositoryFake } from '../../test/fakes/cliente-repository.fake';
import {
  ContratoClienteFacadePort,
  GuardarContratoFisicoInput,
} from '../../../contrato-cliente/public/contrato-cliente.facade.port';
import { TelefonosClienteService } from '../services/telefonos-cliente.service';
import { ActualizarClienteUseCase } from './actualizar-cliente.use-case';
import { ActualizarIpClienteUseCase } from './actualizar-ip-cliente.use-case';
import {
  CrearClienteInput,
  CrearClienteUseCase,
} from './crear-cliente.use-case';

const AHORA = new Date('2026-11-26T18:00:00.000Z');
const { ACTIVO, SUSPENDIDO, DESINSTALADO } = EstadoOperativoCliente;

describe('alta y edición de clientes', () => {
  let clientes: ClienteRepositoryFake;
  let contactosFake: ClienteContactoRepositoryFake;
  let contratosGuardados: GuardarContratoFisicoInput[];
  let contratos: ContratoClienteFacadePort;
  let unidad: UnidadDeTrabajoEnMemoria;
  let zonasVerificadas: number[];
  let zonas: ZonaFacturacionFacadePort;
  let verificaciones: object[];
  let ubicacionesVerificadas: object[];
  let ubicaciones: UbicacionFacadePort;
  let servicios: ServicioFacadePort;
  const reloj = new RelojFijo(AHORA);

  beforeEach(() => {
    clientes = new ClienteRepositoryFake();
    contactosFake = new ClienteContactoRepositoryFake();
    contratosGuardados = [];
    contratos = {
      guardarContratoFisico: (c) => {
        contratosGuardados.push(c);
        return Promise.resolve();
      },
    };
    unidad = new UnidadDeTrabajoEnMemoria();
    zonasVerificadas = [];
    // La zona 99 no admite clientes.
    zonas = {
      verificarAsignable: (id) => {
        zonasVerificadas.push(id);
        return id === 99
          ? Promise.reject(new Error('zona eliminada'))
          : Promise.resolve();
      },
      listarConfiguracionesCorte: () => Promise.resolve([]),
      listarCiclosFacturacion: () => Promise.resolve([]),
    };
    verificaciones = [];
    ubicacionesVerificadas = [];
    // El sector 99 no cuadra con ningún municipio.
    ubicaciones = {
      verificarAsignacion: (input) => {
        ubicacionesVerificadas.push({ ...input, enUnidad: unidad.abierta });
        return input.nueva.sectorId === 99
          ? Promise.reject(new Error('sector de otro municipio'))
          : Promise.resolve();
      },
    };
    const anotar = (verificacion: object) => {
      verificaciones.push({ ...verificacion, enUnidad: unidad.abierta });
    };
    // El plan 99 no admite asignaciones.
    servicios = {
      verificarPlanAsignable: (input) => {
        anotar(input);
        return input.planId === 99
          ? Promise.reject(new Error('plan inactivo'))
          : Promise.resolve();
      },
      verificarPlanVigente: () => Promise.resolve(),
      verificarServiciosAsignables: (input) => {
        anotar(input);
        return Promise.resolve();
      },
    };
  });

  describe('CrearClienteUseCase', () => {
    const input: CrearClienteInput = {
      cliente: {
        nombre: 'Ana',
        estadoInicial: ACTIVO,
        empresaId: 1,
        facturacionZonaId: 2,
        servicioInternetId: 3,
        mikrotikRouterId: 5,
      },
      ip: { direccionIp: '10.0.0.2' },
      coordenadas: ['15.3', '-91.4'],
      servicioIds: [8],
      contrato: { idContrato: 'C-1' },
    };

    function crear(factura?: FacturacionFacadePort) {
      return new CrearClienteUseCase(
        clientes,
        factura ?? {
          generarPrimeraFactura: () =>
            Promise.resolve({
              estadoCobranza: EstadoCobranzaCliente.PAGO_PENDIENTE,
            }),
          emitirFacturaCiclo: () => Promise.reject(new Error('no se usa')),
        },
        contratos,
        unidad,
        zonas,
        servicios,
        ubicaciones,
        reloj,
        contactosFake,
        new TelefonosClienteService(clientes, contactosFake),
      );
    }

    const contacto = {
      nombre: 'Rosa',
      telefono: '33331234',
      relacion: RelacionContactoCliente.FAMILIAR,
      whatsapp: true,
      nota: null,
    };
    const numeros = () =>
      contactosFake.filas.map((c) => [c.nombre, c.telefono, c.esPrincipal]);

    it('el contacto marcado como principal es el teléfono de la ficha', async () => {
      const cliente = await crear().execute({
        ...input,
        contactos: [{ ...contacto, esPrincipal: true }],
      });

      expect(cliente.toPrimitives().telefono).toBe('33331234');
      // Sin un «Titular» de más.
      expect(numeros()).toEqual([['Rosa', '33331234', true]]);
    });

    it('una referencia anotada en los contactos se copia en la ficha', async () => {
      const cliente = await crear().execute({
        ...input,
        contactos: [
          { ...contacto, relacion: RelacionContactoCliente.REFERENCIA },
        ],
      });

      expect(clientes.filas.get(cliente.id!)).toMatchObject({
        contactoReferenciaNombre: 'Rosa',
        contactoReferenciaTelefono: '33331234',
      });
    });

    it('admite un solo número principal', () => {
      const dos = [
        { ...contacto, esPrincipal: true },
        { ...contacto, telefono: '44441234', esPrincipal: true },
      ];

      expect(() => crear().execute({ ...input, contactos: dos })).toThrow(
        ClienteContactoPrincipalRepetidoError,
      );
      expect(() =>
        crear().execute({
          ...input,
          cliente: { ...input.cliente, telefono: '55551234' },
          contactos: [{ ...contacto, esPrincipal: true }],
        }),
      ).toThrow(ClienteContactoPrincipalRepetidoError);
    });

    it('guarda cliente, ubicación, IP, servicios, cobranza y contrato juntos', async () => {
      const cliente = await crear().execute(input);
      const id = cliente.id!;

      expect(cliente.toPrimitives()).toMatchObject({
        estadoCliente: ACTIVO,
        estadoCobranza: EstadoCobranzaCliente.PAGO_PENDIENTE,
        estadoServicioMikrotik: EstadoServicioMikrotik.PENDIENTE_APLICAR,
      });
      expect(clientes.ubicaciones.get(id)).toEqual({
        latitud: 15.3,
        longitud: -91.4,
      });
      expect(clientes.ips.get(id)).toEqual({ direccionIp: '10.0.0.2' });
      expect(clientes.servicios.get(id)).toEqual([8]);
      expect(contratosGuardados).toEqual([
        { idContrato: 'C-1', clienteId: id },
      ]);
      expect(unidad.aperturas).toHaveLength(1);
    });

    it('guarda los contactos adicionales con el cliente', async () => {
      const cliente = await crear().execute({
        ...input,
        contactos: [
          {
            nombre: ' Rosa ',
            telefono: '5555-1234',
            relacion: RelacionContactoCliente.FAMILIAR,
            whatsapp: true,
            nota: null,
          },
        ],
      });

      expect(contactosFake.filas).toMatchObject([
        { clienteId: cliente.id, nombre: 'Rosa' },
      ]);
    });

    it('con más contactos que el máximo no guarda nada', () => {
      const contacto = {
        nombre: 'Rosa',
        telefono: '5555-1234',
        relacion: RelacionContactoCliente.OTRO,
        whatsapp: true,
        nota: null,
      };

      expect(() =>
        crear().execute({
          ...input,
          contactos: Array.from(
            { length: MAX_CONTACTOS_CLIENTE + 1 },
            () => contacto,
          ),
        }),
      ).toThrow(ClienteContactosLimiteError);
      expect(clientes.filas.size).toBe(0);
    });

    it('sin coordenadas ni contrato no los registra', async () => {
      const cliente = await crear().execute({
        ...input,
        coordenadas: [],
        contrato: null,
      });

      expect(clientes.ubicaciones.has(cliente.id!)).toBe(false);
      expect(contratosGuardados).toHaveLength(0);
    });

    it('no guarda nada si la zona no admite clientes', async () => {
      await expect(
        crear().execute({
          ...input,
          cliente: { ...input.cliente, facturacionZonaId: 99 },
        }),
      ).rejects.toThrow('zona eliminada');
      expect(clientes.ips.size).toBe(0);
      expect(contratosGuardados).toHaveLength(0);
    });

    it('verifica el plan y los servicios dentro de la unidad', async () => {
      await crear().execute(input);

      expect(verificaciones).toEqual([
        { planId: 3, enUnidad: true },
        { servicioIds: [8], enUnidad: true },
      ]);
    });

    it('no guarda nada si el plan no admite asignaciones', async () => {
      await expect(
        crear().execute({
          ...input,
          cliente: { ...input.cliente, servicioInternetId: 99 },
        }),
      ).rejects.toThrow('plan inactivo');
      expect(clientes.ips.size).toBe(0);
      expect(contratosGuardados).toHaveLength(0);
    });

    it('verifica la ubicación completa dentro de la unidad', async () => {
      await crear().execute({
        ...input,
        cliente: {
          ...input.cliente,
          departamentoId: 8,
          municipioId: 120,
          sectorId: 2,
        },
      });

      expect(ubicacionesVerificadas).toEqual([
        {
          nueva: { departamentoId: 8, municipioId: 120, sectorId: 2 },
          enUnidad: true,
        },
      ]);
    });

    it('no guarda nada si la ubicación no cuadra', async () => {
      await expect(
        crear().execute({
          ...input,
          cliente: { ...input.cliente, sectorId: 99 },
        }),
      ).rejects.toThrow('sector de otro municipio');
      expect(clientes.ips.size).toBe(0);
    });

    it('si la factura falla, el alta falla', async () => {
      const factura = {
        generarPrimeraFactura: () => Promise.reject(new Error('zona caída')),
        emitirFacturaCiclo: () => Promise.reject(new Error('no se usa')),
      };

      await expect(crear(factura).execute(input)).rejects.toThrow('zona caída');
      expect(contratosGuardados).toHaveLength(0);
    });
  });

  describe('ActualizarClienteUseCase', () => {
    const base = {
      clienteId: 7,
      usuarioId: 4,
      empresaId: 1,
      perfil: { nombre: 'María' },
      asignaciones: {},
    };
    let estadoAcceso: EstadoAccesoInternet | null;
    const accesos = {
      buscarPppoeVigenteDelCliente: () =>
        Promise.resolve(estadoAcceso && { estado: estadoAcceso }),
    } as unknown as PppoeAccesoInternetFacadePort;
    beforeEach(() => {
      estadoAcceso = null;
    });
    const actualizar = () =>
      new ActualizarClienteUseCase(
        clientes,
        contratos,
        unidad,
        zonas,
        servicios,
        ubicaciones,
        accesos,
        reloj,
        new TelefonosClienteService(clientes, contactosFake),
      );

    it('verifica el plan y los servicios que llegan, con el cliente', async () => {
      clientes.sembrar();

      await actualizar().execute({
        ...base,
        asignaciones: { servicioInternetId: 3 },
        servicioIds: [8],
      });

      expect(verificaciones).toEqual([
        { planId: 3, clienteId: 7, enUnidad: true },
        { servicioIds: [8], clienteId: 7, enUnidad: true },
      ]);
    });

    it('sin plan ni servicios no verifica nada', async () => {
      clientes.sembrar();

      await actualizar().execute(base);

      expect(verificaciones).toEqual([]);
    });

    it('envía la ubicación anterior y la que quedará', async () => {
      clientes.sembrar({ departamentoId: 8, municipioId: 120, sectorId: 2 });

      await actualizar().execute({
        ...base,
        asignaciones: { sectorId: null },
      });

      expect(ubicacionesVerificadas).toEqual([
        {
          nueva: { departamentoId: 8, municipioId: 120, sectorId: null },
          anterior: { departamentoId: 8, municipioId: 120, sectorId: 2 },
          enUnidad: true,
        },
      ]);
      expect(clientes.filas.get(7)?.sectorId).toBeNull();
    });

    it('una ubicación rechazada no cambia al cliente', async () => {
      clientes.sembrar({ sectorId: 2 });

      await expect(
        actualizar().execute({ ...base, asignaciones: { sectorId: 99 } }),
      ).rejects.toThrow('sector de otro municipio');
      expect(clientes.filas.get(7)?.sectorId).toBe(2);
    });

    it('un plan rechazado no cambia al cliente', async () => {
      clientes.sembrar({ servicioInternetId: 3 });

      await expect(
        actualizar().execute({
          ...base,
          asignaciones: { servicioInternetId: 99 },
        }),
      ).rejects.toThrow('plan inactivo');
      expect(clientes.filas.get(7)?.servicioInternetId).toBe(3);
    });

    it('lo que no llega no se toca', async () => {
      clientes.sembrar({
        telefono: '12345678',
        estadoCliente: SUSPENDIDO,
        estadoCobranza: EstadoCobranzaCliente.MOROSO,
      });

      await actualizar().execute(base);

      expect(clientes.filas.get(7)).toMatchObject({
        telefono: '12345678',
        estadoCliente: SUSPENDIDO,
        estadoCobranza: EstadoCobranzaCliente.MOROSO,
      });
      expect(clientes.servicios.has(7)).toBe(false);
      expect(clientes.historial).toHaveLength(0);
    });

    it('una lista vacía quita los servicios', async () => {
      clientes.sembrar();

      await actualizar().execute({ ...base, servicioIds: [] });

      expect(clientes.servicios.get(7)).toEqual([]);
    });

    it('verifica la zona solo cuando llega una', async () => {
      clientes.sembrar();

      await actualizar().execute(base);
      expect(zonasVerificadas).toEqual([]);

      await expect(
        actualizar().execute({
          ...base,
          asignaciones: { facturacionZonaId: 99 },
        }),
      ).rejects.toThrow('zona eliminada');
      expect(zonasVerificadas).toEqual([99]);
    });

    it('un cambio manual de estado queda en el historial', async () => {
      clientes.sembrar();

      await actualizar().execute({ ...base, estado: DESINSTALADO });

      expect(clientes.filas.get(7)).toMatchObject({
        estadoCliente: DESINSTALADO,
        desinstaladoEn: AHORA,
      });
      expect(clientes.historial).toEqual([
        expect.objectContaining({
          tipoCambio: TipoCambioCliente.DESINSTALACION,
          estadoAnterior: ACTIVO,
          cambiadoPorId: 4,
        }),
      ]);
    });

    it.each([
      EstadoAccesoInternet.CONFIGURANDO,
      EstadoAccesoInternet.ACTIVO,
      EstadoAccesoInternet.SUSPENDIDO,
    ])('con PPPoE %s no cambia el estado a mano', async (acceso) => {
      estadoAcceso = acceso;
      clientes.sembrar({ telefono: '12345678' });

      for (const estado of [
        SUSPENDIDO,
        DESINSTALADO,
        EstadoOperativoCliente.EN_INSTALACION,
      ]) {
        await expect(actualizar().execute({ ...base, estado })).rejects.toThrow(
          ClienteEstadoDependePppoeError,
        );
      }

      expect(clientes.filas.get(7)).toMatchObject({
        estadoCliente: ACTIVO,
        telefono: '12345678',
      });
      expect(clientes.historial).toHaveLength(0);
    });

    it('con PPPoE deja editar reenviando el mismo estado', async () => {
      estadoAcceso = EstadoAccesoInternet.ACTIVO;
      clientes.sembrar();

      await actualizar().execute({ ...base, estado: ACTIVO });

      expect(clientes.historial).toHaveLength(0);
    });

    it('con el acceso aún sin crear en el router sí lo cambia', async () => {
      estadoAcceso = EstadoAccesoInternet.PENDIENTE;
      clientes.sembrar();

      await actualizar().execute({ ...base, estado: SUSPENDIDO });

      expect(clientes.filas.get(7)?.estadoCliente).toBe(SUSPENDIDO);
    });

    it('con PPPoE en el router no cambia el plan a mano', async () => {
      estadoAcceso = EstadoAccesoInternet.ACTIVO;
      clientes.sembrar({ servicioInternetId: 2 });

      await expect(
        actualizar().execute({
          ...base,
          asignaciones: { servicioInternetId: 3 },
        }),
      ).rejects.toThrow(ClientePlanDependePppoeError);

      // Reenviar el plan actual sí se admite.
      await actualizar().execute({
        ...base,
        asignaciones: { servicioInternetId: 2 },
      });
    });

    it('inexistente o eliminado', async () => {
      await expect(actualizar().execute(base)).rejects.toThrow(
        ClienteNoEncontradoError,
      );

      clientes.sembrar({ isEliminado: true });
      await expect(actualizar().execute(base)).rejects.toThrow(
        ClienteEliminadoError,
      );
    });
  });

  describe('ActualizarIpClienteUseCase', () => {
    const input = {
      clienteId: 7,
      direccionIp: '10.0.0.9',
      gateway: '10.0.0.1',
      mascara: '255.255.255.0',
    };

    it('guarda la IP de un cliente vigente', async () => {
      clientes.sembrar();

      await expect(
        new ActualizarIpClienteUseCase(clientes).execute(input),
      ).resolves.toMatchObject({ clienteId: 7, direccionIp: '10.0.0.9' });
    });

    it('rechaza a un cliente eliminado', async () => {
      clientes.sembrar({ isEliminado: true });

      await expect(
        new ActualizarIpClienteUseCase(clientes).execute(input),
      ).rejects.toThrow(ClienteEliminadoError);
    });
  });
});
