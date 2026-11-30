import {
  CasoMora,
  LoteCorte,
  RenglonCorte,
  EstadoAvisoMora as EstadoAvisoPrisma,
  EstadoCasoMora as EstadoCasoPrisma,
  EstadoLoteCorte as EstadoLotePrisma,
  EstadoRenglonCorte as EstadoRenglonPrisma,
  ModoLoteCorte as ModoLotePrisma,
  MotivoCierreCasoMora as MotivoCierrePrisma,
  OrigenLoteCorte as OrigenLotePrisma,
  Prisma,
} from '@prisma/client';
import { CasoMoraEntity } from '../../domain/entities/caso-mora.entity';
import { LoteCorteEntity } from '../../domain/entities/lote-corte.entity';
import { RenglonCorteEntity } from '../../domain/entities/renglon-corte.entity';
import {
  EstadoAvisoMora,
  EstadoCasoMora,
  MotivoCierreCasoMora,
} from '../../domain/enums/caso-mora.enum';
import {
  EstadoLoteCorte,
  EstadoRenglonCorte,
  ModoLoteCorte,
  OrigenLoteCorte,
} from '../../domain/enums/lote-corte.enum';

/** Única conversión entre Prisma y el dominio de cobranza (enums, montos y fechas). */
export class CobranzaPrismaMapper {
  static casoToDomain(r: CasoMora): CasoMoraEntity {
    return CasoMoraEntity.hydrate({
      id: r.id,
      clienteId: r.clienteId,
      facturacionZonaId: r.facturacionZonaId,
      estado: r.estado as EstadoCasoMora,
      facturasVencidas: r.facturasVencidas,
      montoVencido: Number(r.montoVencido),
      facturaMasAntiguaId: r.facturaMasAntiguaId,
      umbralAplicado: r.umbralAplicado,
      diasGraciaAplicados: r.diasGraciaAplicados,
      estadoAviso: r.estadoAviso as EstadoAvisoMora,
      avisoEnviadoEn: r.avisoEnviadoEn,
      avisoPrimerIntentoEn: r.avisoPrimerIntentoEn,
      cortarDesde: CobranzaPrismaMapper.aFecha(r.cortarDesde),
      suspendidoEn: r.suspendidoEn,
      cerradoEn: r.cerradoEn,
      motivoCierre: r.motivoCierre as MotivoCierreCasoMora | null,
      cerradoPorId: r.cerradoPorId,
      comentarioCierre: r.comentarioCierre,
      creadoEn: r.creadoEn,
      actualizadoEn: r.actualizadoEn,
    });
  }

  static casoToCreate(
    caso: CasoMoraEntity,
  ): Prisma.CasoMoraUncheckedCreateInput {
    const p = caso.toPrimitives();
    return {
      clienteId: p.clienteId,
      facturacionZonaId: p.facturacionZonaId,
      facturasVencidas: p.facturasVencidas,
      montoVencido: new Prisma.Decimal(p.montoVencido),
      facturaMasAntiguaId: p.facturaMasAntiguaId,
      umbralAplicado: p.umbralAplicado,
      diasGraciaAplicados: p.diasGraciaAplicados,
      ...CobranzaPrismaMapper.casoToUpdate(caso),
      creadoEn: p.creadoEn,
    };
  }

  /** Lo que cambia durante la vida del caso. */
  static casoToUpdate(caso: CasoMoraEntity) {
    const p = caso.toPrimitives();
    return {
      estado: p.estado as EstadoCasoPrisma,
      estadoAviso: p.estadoAviso as EstadoAvisoPrisma,
      avisoEnviadoEn: p.avisoEnviadoEn,
      avisoPrimerIntentoEn: p.avisoPrimerIntentoEn,
      cortarDesde: CobranzaPrismaMapper.deFecha(p.cortarDesde),
      suspendidoEn: p.suspendidoEn,
      cerradoEn: p.cerradoEn,
      motivoCierre: p.motivoCierre as MotivoCierrePrisma | null,
      cerradoPorId: p.cerradoPorId,
      comentarioCierre: p.comentarioCierre,
      actualizadoEn: p.actualizadoEn,
    } satisfies Prisma.CasoMoraUncheckedUpdateManyInput;
  }

  static loteToCreate(
    lote: LoteCorteEntity,
  ): Prisma.LoteCorteUncheckedCreateInput {
    const p = lote.toPrimitives();
    return {
      facturacionZonaId: p.facturacionZonaId,
      fechaOperativa: CobranzaPrismaMapper.deFecha(p.fechaOperativa)!,
      origen: p.origen as OrigenLotePrisma,
      modo: p.modo as ModoLotePrisma,
      estado: p.estado as EstadoLotePrisma,
      creadoPorId: p.creadoPorId,
      aprobadoPorId: p.aprobadoPorId,
      aprobadoEn: p.aprobadoEn,
      creadoEn: p.creadoEn,
      actualizadoEn: p.actualizadoEn,
    };
  }

  static renglonToCreate(
    renglon: RenglonCorteEntity,
    loteCorteId: number,
  ): Prisma.RenglonCorteCreateManyInput {
    const p = renglon.toPrimitives();
    return {
      loteCorteId,
      casoMoraId: p.casoMoraId,
      clienteId: p.clienteId,
      accesoInternetId: p.accesoInternetId,
      cuentaPppoeId: p.cuentaPppoeId,
      mikrotikRouterId: p.mikrotikRouterId,
      estado: p.estado as EstadoRenglonPrisma,
      facturasVencidas: p.facturasVencidas,
      montoVencido: new Prisma.Decimal(p.montoVencido),
      sinAviso: p.sinAviso,
      intentos: p.intentos,
      errorCodigo: p.errorCodigo,
      errorMensaje: p.errorMensaje,
      creadoEn: p.creadoEn,
      actualizadoEn: p.actualizadoEn,
    };
  }

  static loteToDomain(r: LoteCorte): LoteCorteEntity {
    return LoteCorteEntity.hydrate({
      id: r.id,
      facturacionZonaId: r.facturacionZonaId,
      fechaOperativa: CobranzaPrismaMapper.aFecha(r.fechaOperativa)!,
      origen: r.origen as OrigenLoteCorte,
      modo: r.modo as ModoLoteCorte,
      estado: r.estado as EstadoLoteCorte,
      creadoPorId: r.creadoPorId,
      aprobadoPorId: r.aprobadoPorId,
      aprobadoEn: r.aprobadoEn,
      ejecutadoPorId: r.ejecutadoPorId,
      ejecucionIniciadaEn: r.ejecucionIniciadaEn,
      ejecucionTerminadaEn: r.ejecucionTerminadaEn,
      canceladoPorId: r.canceladoPorId,
      canceladoEn: r.canceladoEn,
      motivoCancelacion: r.motivoCancelacion,
      creadoEn: r.creadoEn,
      actualizadoEn: r.actualizadoEn,
    });
  }

  /** Lo que cambia durante la vida del lote. */
  static loteToUpdate(lote: LoteCorteEntity) {
    const p = lote.toPrimitives();
    return {
      estado: p.estado as EstadoLotePrisma,
      aprobadoPorId: p.aprobadoPorId,
      aprobadoEn: p.aprobadoEn,
      ejecutadoPorId: p.ejecutadoPorId,
      ejecucionIniciadaEn: p.ejecucionIniciadaEn,
      ejecucionTerminadaEn: p.ejecucionTerminadaEn,
      canceladoPorId: p.canceladoPorId,
      canceladoEn: p.canceladoEn,
      motivoCancelacion: p.motivoCancelacion,
      actualizadoEn: p.actualizadoEn,
    } satisfies Prisma.LoteCorteUncheckedUpdateManyInput;
  }

  static renglonToDomain(r: RenglonCorte): RenglonCorteEntity {
    return RenglonCorteEntity.hydrate({
      id: r.id,
      loteCorteId: r.loteCorteId,
      casoMoraId: r.casoMoraId,
      clienteId: r.clienteId,
      accesoInternetId: r.accesoInternetId,
      cuentaPppoeId: r.cuentaPppoeId,
      mikrotikRouterId: r.mikrotikRouterId,
      estado: r.estado as EstadoRenglonCorte,
      facturasVencidas: r.facturasVencidas,
      montoVencido: Number(r.montoVencido),
      sinAviso: r.sinAviso,
      intentos: r.intentos,
      pppoeOperacionId: r.pppoeOperacionId,
      errorCodigo: r.errorCodigo,
      errorMensaje: r.errorMensaje,
      excluidoPorId: r.excluidoPorId,
      excluidoEn: r.excluidoEn,
      motivoExclusion: r.motivoExclusion,
      creadoEn: r.creadoEn,
      actualizadoEn: r.actualizadoEn,
    });
  }

  static renglonToUpdate(renglon: RenglonCorteEntity) {
    const p = renglon.toPrimitives();
    return {
      accesoInternetId: p.accesoInternetId,
      cuentaPppoeId: p.cuentaPppoeId,
      mikrotikRouterId: p.mikrotikRouterId,
      estado: p.estado as EstadoRenglonPrisma,
      intentos: p.intentos,
      pppoeOperacionId: p.pppoeOperacionId,
      errorCodigo: p.errorCodigo,
      errorMensaje: p.errorMensaje,
      excluidoPorId: p.excluidoPorId,
      excluidoEn: p.excluidoEn,
      motivoExclusion: p.motivoExclusion,
      actualizadoEn: p.actualizadoEn,
    } satisfies Prisma.RenglonCorteUncheckedUpdateManyInput;
  }

  /** Columna `@db.Date` (medianoche UTC) → `YYYY-MM-DD`. */
  static aFecha(valor: Date | null): string | null {
    return valor && valor.toISOString().slice(0, 10);
  }

  static deFecha(valor: string | null): Date | null {
    return valor ? new Date(`${valor}T00:00:00.000Z`) : null;
  }
}
