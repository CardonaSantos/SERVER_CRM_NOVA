import { CarteraCicloQueryPort } from '../../domain/ports/cartera-ciclo-query.port';
import {
  ClienteDelCiclo,
  FacturaPorRecordar,
} from '../../domain/read-models/cartera-ciclo.read-model';

/** Clientes por zona en memoria. */
export class CarteraCicloFake implements CarteraCicloQueryPort {
  readonly clientes = new Map<number, ClienteDelCiclo[]>();
  empresa: string | null = 'Empresa Demo';

  agregar(
    zonaId: number,
    cliente: Partial<ClienteDelCiclo> & { clienteId: number },
  ): void {
    const lista = this.clientes.get(zonaId) ?? [];
    lista.push({
      nombre: 'Cliente',
      apellidos: `Número ${cliente.clienteId}`,
      enviarRecordatorio: true,
      ...cliente,
    });
    this.clientes.set(zonaId, lista);
  }

  clientesFacturables(zonaId: number): Promise<ClienteDelCiclo[]> {
    return Promise.resolve(
      (this.clientes.get(zonaId) ?? []).map((c) => ({ ...c })),
    );
  }

  readonly porRecordar = new Map<number, FacturaPorRecordar[]>();

  facturasPorRecordar(zonaId: number): Promise<FacturaPorRecordar[]> {
    return Promise.resolve(
      (this.porRecordar.get(zonaId) ?? []).map((f) => ({ ...f })),
    );
  }

  nombreEmpresa(): Promise<string | null> {
    return Promise.resolve(this.empresa);
  }
}
