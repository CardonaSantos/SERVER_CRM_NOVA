import { ComunicacionEntity } from '../../domain/entities/comunicacion.entity';
import {
  EstadoComunicacion,
  MotivoComunicacion,
} from '../../domain/enums/comunicacion.enum';
import { ComunicacionQueryPort } from '../../domain/ports/comunicacion-query.port';
import {
  ComunicacionEncolada,
  ComunicacionRepositoryPort,
} from '../../domain/ports/comunicacion-repository.port';
import { ComunicacionProps } from '../../domain/props/comunicacion.props';
import {
  ComunicacionClienteFiltros,
  ComunicacionClienteItem,
  EstadoComunicacionReadModel,
} from '../../domain/read-models/comunicacion.read-model';
import { Paginacion, ResultadoPaginado } from 'src/common/hexagonal/paginacion';
import { deudaInformada } from '../../domain/policies/comunicacion.policy';

/** Cola de comunicaciones en memoria; cada lectura devuelve una copia. */
export class ComunicacionesFake
  implements ComunicacionRepositoryPort, ComunicacionQueryPort
{
  filas: ComunicacionProps[] = [];

  async encolar(
    comunicacion: ComunicacionEntity,
  ): Promise<ComunicacionEncolada> {
    const p = comunicacion.toPrimitives();
    const existente = this.filas.find(
      (f) => f.claveIdempotencia === p.claveIdempotencia,
    );
    if (existente) {
      return {
        id: existente.id!,
        clienteId: existente.clienteId,
        tipo: existente.tipo,
        creada: false,
      };
    }
    const id = this.filas.length + 1;
    this.filas.push({ ...p, id });
    return { id, clienteId: p.clienteId, tipo: p.tipo, creada: true };
  }

  async tomarSiguiente(ahora: Date): Promise<ComunicacionEntity | null> {
    const siguiente = this.filas
      .filter(
        (f) =>
          f.estado === EstadoComunicacion.PENDIENTE &&
          f.programadaPara <= ahora,
      )
      .sort(
        (a, b) =>
          a.programadaPara.getTime() - b.programadaPara.getTime() ||
          a.id! - b.id!,
      )[0];
    if (!siguiente) return null;
    siguiente.estado = EstadoComunicacion.ENVIANDO;
    siguiente.actualizadoEn = ahora;
    return ComunicacionEntity.hydrate({ ...siguiente });
  }

  async tomarPorId(
    id: number,
    ahora: Date,
  ): Promise<ComunicacionEntity | null> {
    const fila = this.filas.find((f) => f.id === id);
    if (!fila || fila.estado !== EstadoComunicacion.PENDIENTE) return null;
    fila.estado = EstadoComunicacion.ENVIANDO;
    fila.actualizadoEn = ahora;
    return ComunicacionEntity.hydrate({ ...fila });
  }

  async guardarResultado(comunicacion: ComunicacionEntity): Promise<boolean> {
    const fila = this.fila(comunicacion.id!);
    if (fila.estado !== EstadoComunicacion.ENVIANDO) return false;
    Object.assign(fila, comunicacion.toPrimitives());
    return true;
  }

  async marcarAbandonadas(limite: Date, ahora: Date): Promise<number[]> {
    const abandonadas = this.filas.filter(
      (f) =>
        f.estado === EstadoComunicacion.ENVIANDO && f.actualizadoEn < limite,
    );
    for (const f of abandonadas) {
      f.estado = EstadoComunicacion.SIN_CONFIRMAR;
      f.motivoEstado = MotivoComunicacion.ENVIO_SIN_CONFIRMAR;
      f.actualizadoEn = ahora;
    }
    return abandonadas.map((f) => f.id!);
  }

  async hayPorDespachar(ahora: Date, limiteAbandono: Date): Promise<boolean> {
    return this.filas.some(
      (f) =>
        (f.estado === EstadoComunicacion.PENDIENTE &&
          f.programadaPara <= ahora) ||
        (f.estado === EstadoComunicacion.ENVIANDO &&
          f.actualizadoEn < limiteAbandono),
    );
  }

  async findEstadoPorClave(
    clave: string,
  ): Promise<EstadoComunicacionReadModel | null> {
    const f = this.filas.find((x) => x.claveIdempotencia === clave);
    if (!f) return null;
    return {
      id: f.id!,
      clienteId: f.clienteId,
      tipo: f.tipo,
      estado: f.estado,
      motivo: f.motivoEstado,
      intentos: f.intentos,
      programadaPara: f.programadaPara,
      primerIntentoEn: f.primerIntentoEn,
      enviadaEn: f.enviadaEn,
    };
  }

  async findDeCliente(
    clienteId: number,
    _filtros: ComunicacionClienteFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<ComunicacionClienteItem>> {
    const items = this.filas
      .filter((f) => f.clienteId === clienteId)
      .reverse()
      .map((f) => ({
        id: f.id!,
        tipo: f.tipo,
        estado: f.estado,
        motivo: f.motivoEstado,
        plantilla: f.plantilla,
        destinos: [...f.destinos],
        intentos: f.intentos,
        errorCodigo: f.errorCodigo,
        programadaPara: f.programadaPara,
        primerIntentoEn: f.primerIntentoEn,
        enviadaEn: f.enviadaEn,
        facturaInternetId: f.facturaInternetId,
        deuda: deudaInformada(f.tipo, f.variables),
        creadoEn: f.creadoEn,
      }));
    return { items, total: items.length, ...paginacion };
  }

  fila(id: number): ComunicacionProps {
    return this.filas.find((f) => f.id === id)!;
  }
}
