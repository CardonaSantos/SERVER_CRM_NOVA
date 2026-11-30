import { CasoMoraEntity } from '../../domain/entities/caso-mora.entity';
import { EstadoCasoMora } from '../../domain/enums/caso-mora.enum';
import {
  CobranzaCasoEstadoInvalidoError,
  CobranzaCasoYaAbiertoError,
} from '../../domain/errors/cobranza.errors';
import { CasoMoraRepositoryPort } from '../../domain/ports/caso-mora-repository.port';
import { CasoMoraProps } from '../../domain/props/caso-mora.props';

const ABIERTOS = [
  EstadoCasoMora.ABIERTO,
  EstadoCasoMora.EN_COLA,
  EstadoCasoMora.SUSPENDIDO,
];

/** Casos en memoria; cada lectura devuelve una copia. */
export class CasosMoraFake implements CasoMoraRepositoryPort {
  filas: CasoMoraProps[] = [];

  async crear(caso: CasoMoraEntity): Promise<CasoMoraEntity> {
    const p = caso.toPrimitives();
    if (
      this.filas.some(
        (f) => f.clienteId === p.clienteId && ABIERTOS.includes(f.estado),
      )
    ) {
      throw new CobranzaCasoYaAbiertoError();
    }
    const fila = { ...p, id: this.filas.length + 1 };
    this.filas.push(fila);
    return CasoMoraEntity.hydrate({ ...fila });
  }

  async guardar(
    caso: CasoMoraEntity,
    estadoEsperado: EstadoCasoMora,
  ): Promise<void> {
    const i = this.filas.findIndex((f) => f.id === caso.id);
    if (i < 0 || this.filas[i].estado !== estadoEsperado) {
      throw new CobranzaCasoEstadoInvalidoError();
    }
    this.filas[i] = caso.toPrimitives();
  }

  async findById(id: number): Promise<CasoMoraEntity | null> {
    const f = this.filas.find((x) => x.id === id);
    return f ? CasoMoraEntity.hydrate({ ...f }) : null;
  }

  async abiertosDeZona(zonaId: number): Promise<CasoMoraEntity[]> {
    return this.filas
      .filter(
        (f) =>
          f.facturacionZonaId === zonaId &&
          (f.estado === EstadoCasoMora.ABIERTO ||
            f.estado === EstadoCasoMora.EN_COLA),
      )
      .map((f) => CasoMoraEntity.hydrate({ ...f }));
  }

  async suspendidos(): Promise<CasoMoraEntity[]> {
    return this.filas
      .filter((f) => f.estado === EstadoCasoMora.SUSPENDIDO)
      .map((f) => CasoMoraEntity.hydrate({ ...f }));
  }

  async clientesConCasoAbierto(
    clienteIds: readonly number[],
  ): Promise<Set<number>> {
    return new Set(
      this.filas
        .filter(
          (f) =>
            clienteIds.includes(f.clienteId) && ABIERTOS.includes(f.estado),
        )
        .map((f) => f.clienteId),
    );
  }

  fila(id: number): CasoMoraProps {
    return this.filas.find((f) => f.id === id)!;
  }

  delCliente(clienteId: number): CasoMoraProps[] {
    return this.filas.filter((f) => f.clienteId === clienteId);
  }
}
