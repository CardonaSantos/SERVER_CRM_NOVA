import {
  FacturacionZona,
  ModoCorteZona as ModoCortePrisma,
  Prisma,
} from '@prisma/client';
import { ZonaFacturacionEntity } from '../../domain/entities/zona-facturacion.entity';
import { ModoCorteZona } from '../../domain/enums/modo-corte-zona.enum';
import {
  ConfiguracionCorteZona,
  ZonaFacturacionConfiguracion,
} from '../../domain/props/zona-facturacion.props';

export class ZonaFacturacionPrismaMapper {
  static toDomain(record: FacturacionZona): ZonaFacturacionEntity {
    return ZonaFacturacionEntity.hydrate({
      ...ZonaFacturacionPrismaMapper.configuracion(record),
      ...ZonaFacturacionPrismaMapper.corte(record),
      id: record.id,
      empresaId: record.empresaId,
      creadoEn: record.creadoEn,
      actualizadoEn: record.actualizadoEn,
      eliminadoEn: record.eliminadoEn,
      eliminadoPorId: record.eliminadoPorId,
    });
  }

  static toCreatePersistence(
    entity: ZonaFacturacionEntity,
  ): Prisma.FacturacionZonaUncheckedCreateInput {
    const props = entity.toPrimitives();

    return {
      ...ZonaFacturacionPrismaMapper.configuracion(props),
      ...ZonaFacturacionPrismaMapper.cortePersistencia(props),
      empresaId: props.empresaId,
      creadoEn: props.creadoEn,
      actualizadoEn: props.actualizadoEn,
    };
  }

  /**
   * Solo la configuración general: el corte se guarda aparte
   * (`toCortePersistence`) para que una edición no pise un cambio de modo.
   * Las columnas que el módulo no administra se conservan.
   */
  static toUpdatePersistence(
    entity: ZonaFacturacionEntity,
  ): Prisma.FacturacionZonaUncheckedUpdateManyInput {
    const props = entity.toPrimitives();

    return {
      ...ZonaFacturacionPrismaMapper.configuracion(props),
      actualizadoEn: props.actualizadoEn,
    };
  }

  static configuracion(
    origen: ZonaFacturacionConfiguracion,
  ): ZonaFacturacionConfiguracion {
    return {
      nombre: origen.nombre,
      diaGeneracionFactura: origen.diaGeneracionFactura,
      diaPago: origen.diaPago,
      diaRecordatorio: origen.diaRecordatorio,
      diaSegundoRecordatorio: origen.diaSegundoRecordatorio,
      enviarRecordatorio: origen.enviarRecordatorio,
      enviarRecordatorioGeneracion: origen.enviarRecordatorioGeneracion,
      enviarAvisoPago: origen.enviarAvisoPago,
      enviarRecordatorio1: origen.enviarRecordatorio1,
      enviarRecordatorio2: origen.enviarRecordatorio2,
    };
  }

  static toCortePersistence(
    entity: ZonaFacturacionEntity,
  ): Prisma.FacturacionZonaUncheckedUpdateManyInput {
    const props = entity.toPrimitives();

    return {
      ...ZonaFacturacionPrismaMapper.cortePersistencia(props),
      actualizadoEn: props.actualizadoEn,
    };
  }

  static corte(record: FacturacionZona): ConfiguracionCorteZona {
    return {
      modoCorte: record.modoCorte as ModoCorteZona,
      facturasVencidasCorte: record.suspenderTrasFacturas,
      diasGraciaCorte: record.diasGraciaCorte,
      maxReintentosCorte: record.maxReintentosCorte,
      corteConfiguradoPorId: record.corteConfiguradoPorId,
      corteConfiguradoEn: record.corteConfiguradoEn,
      modoCorteDesde: record.modoCorteDesde,
    };
  }

  private static cortePersistencia(corte: ConfiguracionCorteZona) {
    return {
      modoCorte: corte.modoCorte as ModoCortePrisma,
      suspenderTrasFacturas: corte.facturasVencidasCorte,
      diasGraciaCorte: corte.diasGraciaCorte,
      maxReintentosCorte: corte.maxReintentosCorte,
      corteConfiguradoPorId: corte.corteConfiguradoPorId,
      corteConfiguradoEn: corte.corteConfiguradoEn,
      modoCorteDesde: corte.modoCorteDesde,
    };
  }
}
