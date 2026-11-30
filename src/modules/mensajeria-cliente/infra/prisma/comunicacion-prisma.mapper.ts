import {
  ComunicacionCliente,
  EstadoComunicacionCliente,
  Prisma,
  TipoComunicacionCliente,
} from '@prisma/client';
import { ComunicacionEntity } from '../../domain/entities/comunicacion.entity';
import {
  EstadoComunicacion,
  MotivoComunicacion,
  TipoComunicacion,
} from '../../domain/enums/comunicacion.enum';

export class ComunicacionPrismaMapper {
  static toDomain(record: ComunicacionCliente): ComunicacionEntity {
    return ComunicacionEntity.hydrate({
      id: record.id,
      claveIdempotencia: record.claveIdempotencia,
      clienteId: record.clienteId,
      tipo: ComunicacionPrismaMapper.tipo(record.tipo),
      plantilla: record.plantilla,
      variables: ComunicacionPrismaMapper.variables(record.variables),
      destinos: record.destinos,
      estado: ComunicacionPrismaMapper.estado(record.estado),
      motivoEstado: ComunicacionPrismaMapper.motivo(record.motivoEstado),
      intentos: record.intentos,
      programadaPara: record.programadaPara,
      primerIntentoEn: record.primerIntentoEn,
      enviadaEn: record.enviadaEn,
      proveedorMensajeIds: record.proveedorMensajeIds,
      errorCodigo: record.errorCodigo,
      facturaInternetId: record.facturaInternetId,
      casoMoraId: record.casoMoraId,
      renglonCorteId: record.renglonCorteId,
      creadoEn: record.creadoEn,
      actualizadoEn: record.actualizadoEn,
    });
  }

  static toCreatePersistence(
    entity: ComunicacionEntity,
  ): Prisma.ComunicacionClienteCreateManyInput {
    const p = entity.toPrimitives();
    return {
      claveIdempotencia: p.claveIdempotencia,
      clienteId: p.clienteId,
      tipo: p.tipo as TipoComunicacionCliente,
      plantilla: p.plantilla,
      variables: p.variables,
      destinos: p.destinos,
      estado: p.estado as EstadoComunicacionCliente,
      motivoEstado: p.motivoEstado,
      intentos: p.intentos,
      programadaPara: p.programadaPara,
      primerIntentoEn: p.primerIntentoEn,
      enviadaEn: p.enviadaEn,
      proveedorMensajeIds: p.proveedorMensajeIds,
      errorCodigo: p.errorCodigo,
      facturaInternetId: p.facturaInternetId,
      casoMoraId: p.casoMoraId,
      renglonCorteId: p.renglonCorteId,
      creadoEn: p.creadoEn,
      actualizadoEn: p.actualizadoEn,
    };
  }

  /** Solo lo que cambia al terminar un intento. */
  static toUpdatePersistence(
    entity: ComunicacionEntity,
  ): Prisma.ComunicacionClienteUpdateManyMutationInput {
    const p = entity.toPrimitives();
    return {
      destinos: p.destinos,
      estado: p.estado as EstadoComunicacionCliente,
      motivoEstado: p.motivoEstado,
      intentos: p.intentos,
      programadaPara: p.programadaPara,
      primerIntentoEn: p.primerIntentoEn,
      enviadaEn: p.enviadaEn,
      proveedorMensajeIds: p.proveedorMensajeIds,
      errorCodigo: p.errorCodigo,
      actualizadoEn: p.actualizadoEn,
    };
  }

  static tipo(tipo: TipoComunicacionCliente): TipoComunicacion {
    return tipo as TipoComunicacion;
  }

  static estado(estado: EstadoComunicacionCliente): EstadoComunicacion {
    return estado as EstadoComunicacion;
  }

  static motivo(motivo: string | null): MotivoComunicacion | null {
    return motivo &&
      (Object.values(MotivoComunicacion) as string[]).includes(motivo)
      ? (motivo as MotivoComunicacion)
      : null;
  }

  /** Lo guardado siempre es un arreglo de textos; cualquier otra cosa se descarta. */
  private static variables(valor: Prisma.JsonValue): string[] {
    return Array.isArray(valor)
      ? valor.filter((v): v is string => typeof v === 'string')
      : [];
  }
}
