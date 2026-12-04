import {
  presentarPaginado,
  RespuestaPaginada,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { EstadoAvisoMora } from '../../domain/enums/caso-mora.enum';
import {
  CasoMoraDetalle,
  CasoMoraListItem,
} from '../../domain/read-models/caso-mora.read-model';
import {
  CasoMoraDetalleResponseDto,
  CasoMoraResponseDto,
} from '../dto/caso-mora-response.dto';

const iso = (f: Date | null) => f?.toISOString() ?? null;

export class CasoMoraPresenter {
  static item(c: CasoMoraListItem): CasoMoraResponseDto {
    return {
      id: c.id,
      cliente: { id: c.cliente.id, nombre: c.cliente.nombre },
      zona: { id: c.zona.id, nombre: c.zona.nombre },
      estado: c.estado,
      estadoAviso: c.estadoAviso,
      simulado: c.estadoAviso === EstadoAvisoMora.OMITIDO_SIMULACION,
      facturasVencidas: c.facturasVencidas,
      montoVencido: c.montoVencido,
      umbralAplicado: c.umbralAplicado,
      diasGraciaAplicados: c.diasGraciaAplicados,
      avisoEnviadoEn: iso(c.avisoEnviadoEn),
      avisoPrimerIntentoEn: iso(c.avisoPrimerIntentoEn),
      cortarDesde: c.cortarDesde,
      suspendidoEn: iso(c.suspendidoEn),
      cerradoEn: iso(c.cerradoEn),
      motivoCierre: c.motivoCierre,
      creadoEn: c.creadoEn.toISOString(),
    };
  }

  static listado(
    r: ResultadoPaginado<CasoMoraListItem>,
  ): RespuestaPaginada<CasoMoraResponseDto> {
    return presentarPaginado(r, CasoMoraPresenter.item);
  }

  static detalle(c: CasoMoraDetalle): CasoMoraDetalleResponseDto {
    return {
      ...CasoMoraPresenter.item(c),
      facturaMasAntiguaId: c.facturaMasAntiguaId,
      cerradoPorId: c.cerradoPorId,
      cerradoPor: c.cerradoPor && {
        id: c.cerradoPor.id,
        nombre: c.cerradoPor.nombre,
      },
      comentarioCierre: c.comentarioCierre,
      renglones: c.renglones.map((r) => ({
        id: r.id,
        loteCorteId: r.loteCorteId,
        fechaLote: r.fechaLote,
        modoLote: r.modoLote,
        estado: r.estado,
        errorCodigo: r.errorCodigo,
      })),
    };
  }
}
