import {
  presentarPaginado,
  RespuestaPaginada,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';

import { VariableDocumento } from '../../domain/policies/documento-credito.policy';
import {
  ContratoVista,
  DocumentoGenerado,
  PlantillaLegalListItem,
  PlantillaLegalVista,
} from '../../domain/read-models/documento.read-model';
import {
  ContratoEnvolturaResponseDto,
  ContratoResponseDto,
  DocumentoGeneradoResponseDto,
  PlantillaLegalItemResponseDto,
  PlantillaLegalResponseDto,
  VariableDocumentoResponseDto,
} from '../dto/documento.dto';

export class DocumentoPresenter {
  static plantillaItem(
    p: PlantillaLegalListItem,
  ): PlantillaLegalItemResponseDto {
    return {
      ...p,
      creadoEn: p.creadoEn.toISOString(),
      actualizadoEn: p.actualizadoEn.toISOString(),
    };
  }

  static plantillas(
    r: ResultadoPaginado<PlantillaLegalListItem>,
  ): RespuestaPaginada<PlantillaLegalItemResponseDto> {
    return presentarPaginado(r, DocumentoPresenter.plantillaItem);
  }

  static plantilla(p: PlantillaLegalVista): PlantillaLegalResponseDto {
    return { ...DocumentoPresenter.plantillaItem(p), contenido: p.contenido };
  }

  static variables(
    v: readonly VariableDocumento[],
  ): VariableDocumentoResponseDto[] {
    return v.map((x) => ({ ...x }));
  }

  static documento(d: DocumentoGenerado): DocumentoGeneradoResponseDto {
    return {
      plantilla: { ...d.plantilla },
      creditoId: d.creditoId,
      texto: d.texto,
      sinResolver: [...d.sinResolver],
    };
  }

  static contrato(c: ContratoVista): ContratoResponseDto {
    return {
      ...c,
      firmadoEn: c.firmadoEn ? c.firmadoEn.toISOString() : null,
      creadoEn: c.creadoEn.toISOString(),
      actualizadoEn: c.actualizadoEn.toISOString(),
    };
  }

  static contratoEnvoltura(
    c: ContratoVista | null,
  ): ContratoEnvolturaResponseDto {
    return { contrato: c ? DocumentoPresenter.contrato(c) : null };
  }
}
