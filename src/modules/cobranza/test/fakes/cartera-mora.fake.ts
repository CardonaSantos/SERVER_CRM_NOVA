import { CicloFacturacionZona } from '../../domain/policies/reactivacion.policy';
import {
  CarteraMoraQueryPort,
  ClienteElegibleMora,
  ClienteParaCorte,
} from '../../domain/ports/cartera-mora-query.port';
import { AccesoPppoeCorte } from '../../domain/policies/cuenta-corte.policy';
import { ResumenMora } from '../../domain/policies/morosidad.policy';
import {
  esElegible,
  SituacionCobranzaCliente,
} from '../../domain/policies/seguimiento-caso.policy';

type ClienteFake = SituacionCobranzaCliente & { nombre: string };

/** Clientes, deuda vencida y accesos PPPoE en memoria. */
export class CarteraMoraFake implements CarteraMoraQueryPort {
  clientes: ClienteFake[] = [];
  deuda = new Map<number, ResumenMora>();
  accesos = new Map<number, AccesoPppoeCorte[]>();

  /** Cliente activo de la zona 1, con `vencidas` facturas vencidas. */
  sembrar(
    clienteId: number,
    vencidas = 0,
    cambios: Partial<ClienteFake> = {},
  ): void {
    this.clientes = this.clientes.filter((c) => c.clienteId !== clienteId);
    this.clientes.push({
      clienteId,
      nombre: `Cliente ${clienteId}`,
      facturacionZonaId: 1,
      eliminado: false,
      desinstalado: false,
      activo: true,
      excluidoDelCorte: false,
      ...cambios,
    });
    this.debe(clienteId, vencidas);
  }

  debe(clienteId: number, vencidas: number, monto = vencidas * 150): void {
    if (vencidas === 0) {
      this.deuda.delete(clienteId);
      return;
    }
    this.deuda.set(clienteId, {
      facturasVencidas: vencidas,
      montoVencido: monto,
      facturaMasAntiguaId: clienteId * 100,
    });
  }

  conCuenta(clienteId: number, cambios: Partial<AccesoPppoeCorte> = {}): void {
    this.accesos.set(clienteId, [
      {
        accesoInternetId: clienteId * 10,
        accesoActivo: true,
        cuentaPppoeId: clienteId * 10 + 1,
        cuentaActiva: true,
        cuentaEnError: false,
        cuentaSuspendida: false,
        mikrotikRouterId: 7,
        ...cambios,
      },
    ]);
  }

  actualizar(clienteId: number, cambios: Partial<ClienteFake>): void {
    const c = this.clientes.find((x) => x.clienteId === clienteId)!;
    Object.assign(c, cambios);
  }

  async clientesElegibles(
    zonaId: number,
    pagina: { despuesDeId: number; limite: number },
  ): Promise<ClienteElegibleMora[]> {
    return this.clientes
      .filter((c) => c.clienteId > pagina.despuesDeId && esElegible(c, zonaId))
      .sort((a, b) => a.clienteId - b.clienteId)
      .slice(0, pagina.limite)
      .map((c) => ({ clienteId: c.clienteId, nombre: c.nombre }));
  }

  async resumenesMora(
    clienteIds: readonly number[],
  ): Promise<Map<number, ResumenMora>> {
    return new Map([...this.deuda].filter(([id]) => clienteIds.includes(id)));
  }

  async situaciones(
    clienteIds: readonly number[],
  ): Promise<Map<number, SituacionCobranzaCliente>> {
    return new Map(
      this.clientes
        .filter((c) => clienteIds.includes(c.clienteId))
        .map((c) => [
          c.clienteId,
          {
            clienteId: c.clienteId,
            facturacionZonaId: c.facturacionZonaId,
            eliminado: c.eliminado,
            desinstalado: c.desinstalado,
            activo: c.activo,
            excluidoDelCorte: c.excluidoDelCorte,
          },
        ]),
    );
  }

  ciclos = new Map<number, CicloFacturacionZona>();
  /** `clienteId:periodo` de las facturas que existen. */
  facturas = new Set<string>();

  async ciclosFacturacion(
    zonaIds: readonly number[],
  ): Promise<Map<number, CicloFacturacionZona>> {
    return new Map([...this.ciclos].filter(([id]) => zonaIds.includes(id)));
  }

  async clientesConFactura(
    pares: ReadonlyArray<{ clienteId: number; periodo: string }>,
  ): Promise<Set<number>> {
    return new Set(
      pares
        .filter((p) => this.facturas.has(`${p.clienteId}:${p.periodo}`))
        .map((p) => p.clienteId),
    );
  }

  async clientesParaCorte(
    clienteIds: readonly number[],
  ): Promise<Map<number, ClienteParaCorte>> {
    return new Map(
      this.clientes
        .filter((c) => clienteIds.includes(c.clienteId))
        .map((c) => [c.clienteId, { empresaId: 1, nombre: c.nombre }]),
    );
  }

  async accesosPppoe(
    clienteIds: readonly number[],
  ): Promise<Map<number, AccesoPppoeCorte[]>> {
    return new Map([...this.accesos].filter(([id]) => clienteIds.includes(id)));
  }
}
