import { Paginacion, ResultadoPaginado } from 'src/common/hexagonal/paginacion';

import {
  CambiosPlantillaLegal,
  NuevaPlantillaLegal,
  PlantillaLegalFiltros,
  PlantillaLegalListItem,
  PlantillaLegalVista,
} from '../read-models/documento.read-model';

export const PLANTILLA_LEGAL_REPOSITORY = Symbol('PLANTILLA_LEGAL_REPOSITORY');

export interface PlantillaLegalRepositoryPort {
  findMany(
    filtros: PlantillaLegalFiltros,
    paginacion: Paginacion,
  ): Promise<ResultadoPaginado<PlantillaLegalListItem>>;
  findById(id: number): Promise<PlantillaLegalVista | null>;
  create(nueva: NuevaPlantillaLegal): Promise<PlantillaLegalVista>;
  /** `null` si no existe. */
  update(
    id: number,
    cambios: CambiosPlantillaLegal,
  ): Promise<PlantillaLegalVista | null>;
  /** `null` si no existe. */
  setActiva(id: number, activa: boolean): Promise<PlantillaLegalVista | null>;
}
