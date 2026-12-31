import {
  presentarPaginado,
  RespuestaPaginada,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { ComunicacionClienteItem } from '../../domain/read-models/comunicacion.read-model';
import { ComunicacionClienteResponseDto } from '../dto/comunicacion-cliente-response.dto';

const fecha = (valor: Date | null): string | null =>
  valor ? valor.toISOString() : null;

export class ComunicacionClientePresenter {
  static item(c: ComunicacionClienteItem): ComunicacionClienteResponseDto {
    return {
      id: c.id,
      tipo: c.tipo,
      estado: c.estado,
      motivo: c.motivo,
      plantilla: c.plantilla,
      destinos: [...c.destinos],
      intentos: c.intentos,
      errorCodigo: c.errorCodigo,
      programadaPara: c.programadaPara.toISOString(),
      primerIntentoEn: fecha(c.primerIntentoEn),
      enviadaEn: fecha(c.enviadaEn),
      facturaInternetId: c.facturaInternetId,
      deuda: c.deuda
        ? {
            facturas: c.deuda.facturas,
            total: c.deuda.total,
            diasGracia: c.deuda.diasGracia,
          }
        : null,
      creadoEn: c.creadoEn.toISOString(),
    };
  }

  static listado(
    resultado: ResultadoPaginado<ComunicacionClienteItem>,
  ): RespuestaPaginada<ComunicacionClienteResponseDto> {
    return presentarPaginado(resultado, (c) =>
      ComunicacionClientePresenter.item(c),
    );
  }
}
