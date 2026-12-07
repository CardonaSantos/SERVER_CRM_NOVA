import {
  presentarPaginado,
  RespuestaPaginada,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';

import {
  CalificacionDetalle,
  ContadoresCredito,
  CreditoDetalle,
  CreditoListItem,
  ResumenCredito,
} from '../../domain/read-models/credito.read-model';
import {
  CalificacionDetalleResponseDto,
  ContadoresCreditoResponseDto,
  CreditoDetalleResponseDto,
  CreditoResponseDto,
  ResumenCreditoResponseDto,
} from '../dto/credito-response.dto';

const iso = (fecha: Date): string => fecha.toISOString();
const isoONulo = (fecha: Date | null): string | null =>
  fecha ? fecha.toISOString() : null;

export class CreditoPresenter {
  static resumen(r: ResumenCredito): ResumenCreditoResponseDto {
    return {
      ...r,
      proximaCuota: r.proximaCuota
        ? { ...r.proximaCuota, fechaVenc: iso(r.proximaCuota.fechaVenc) }
        : null,
    };
  }

  static item(c: CreditoListItem): CreditoResponseDto {
    return {
      ...c,
      fechaInicio: iso(c.fechaInicio),
      fechaFinEstimada: iso(c.fechaFinEstimada),
      creadoEn: iso(c.creadoEn),
      resumen: CreditoPresenter.resumen(c.resumen),
    };
  }

  static listado(
    resultado: ResultadoPaginado<CreditoListItem>,
  ): RespuestaPaginada<CreditoResponseDto> {
    return presentarPaginado(resultado, CreditoPresenter.item);
  }

  static detalle(c: CreditoDetalle): CreditoDetalleResponseDto {
    const { cuotas, pagos, ...resto } = c;
    return {
      ...CreditoPresenter.item(resto),
      cuotas: cuotas.map((cuota) => ({
        ...cuota,
        fechaVenc: iso(cuota.fechaVenc),
        moras: cuota.moras.map((m) => ({
          ...m,
          calculadoEn: iso(m.calculadoEn),
          pagadoEn: isoONulo(m.pagadoEn),
        })),
      })),
      pagos: pagos.map((p) => ({
        ...p,
        fechaPago: iso(p.fechaPago),
        aplicaciones: p.aplicaciones.map((a) => ({ ...a })),
      })),
    };
  }

  static contadores(c: ContadoresCredito): ContadoresCreditoResponseDto {
    return { porEstado: { ...c.porEstado }, total: c.total };
  }

  static calificacion(c: CalificacionDetalle): CalificacionDetalleResponseDto {
    return {
      calificacion: { ...c.calificacion },
      facturas: c.facturas.map((f) => ({
        facturaId: f.facturaId,
        fechaVencimiento: f.fechaVencimiento,
        fechaPagada: f.fechaPagada,
        pagadaATiempo: f.pagadaATiempo,
        diferenciaDias: f.diferenciaDias,
      })),
    };
  }
}
