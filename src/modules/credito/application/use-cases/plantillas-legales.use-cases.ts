import { Inject, Injectable } from '@nestjs/common';

import {
  normalizarPaginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';

import { PlantillaLegalNoEncontradaError } from '../../domain/errors/credito.errors';
import {
  validarVariables,
  VARIABLES_DOCUMENTO,
  VariableDocumento,
} from '../../domain/policies/documento-credito.policy';
import {
  PLANTILLA_LEGAL_REPOSITORY,
  PlantillaLegalRepositoryPort,
} from '../../domain/ports/plantilla-legal-repository.port';
import {
  CambiosPlantillaLegal,
  NuevaPlantillaLegal,
  PlantillaLegalFiltros,
  PlantillaLegalListItem,
  PlantillaLegalVista,
} from '../../domain/read-models/documento.read-model';

@Injectable()
export class ListarPlantillasLegalesUseCase {
  constructor(
    @Inject(PLANTILLA_LEGAL_REPOSITORY)
    private readonly plantillas: PlantillaLegalRepositoryPort,
  ) {}

  execute(
    input: PlantillaLegalFiltros & { page?: number; limit?: number },
  ): Promise<ResultadoPaginado<PlantillaLegalListItem>> {
    const { page, limit, ...filtros } = input;
    return this.plantillas.findMany(
      filtros,
      normalizarPaginacion({ page, limit }),
    );
  }
}

@Injectable()
export class ObtenerPlantillaLegalUseCase {
  constructor(
    @Inject(PLANTILLA_LEGAL_REPOSITORY)
    private readonly plantillas: PlantillaLegalRepositoryPort,
  ) {}

  async execute(id: number): Promise<PlantillaLegalVista> {
    const plantilla = await this.plantillas.findById(id);
    if (!plantilla) throw new PlantillaLegalNoEncontradaError();
    return plantilla;
  }
}

@Injectable()
export class CrearPlantillaLegalUseCase {
  constructor(
    @Inject(PLANTILLA_LEGAL_REPOSITORY)
    private readonly plantillas: PlantillaLegalRepositoryPort,
  ) {}

  /** Una variable que no existe se rechaza al guardar, no al imprimir el contrato. */
  async execute(nueva: NuevaPlantillaLegal): Promise<PlantillaLegalVista> {
    validarVariables(nueva.contenido);
    return this.plantillas.create(nueva);
  }
}

@Injectable()
export class ActualizarPlantillaLegalUseCase {
  constructor(
    @Inject(PLANTILLA_LEGAL_REPOSITORY)
    private readonly plantillas: PlantillaLegalRepositoryPort,
  ) {}

  async execute(
    id: number,
    cambios: CambiosPlantillaLegal,
  ): Promise<PlantillaLegalVista> {
    if (cambios.contenido !== undefined) validarVariables(cambios.contenido);
    const plantilla = await this.plantillas.update(id, cambios);
    if (!plantilla) throw new PlantillaLegalNoEncontradaError();
    return plantilla;
  }
}

@Injectable()
export class CambiarEstadoPlantillaLegalUseCase {
  constructor(
    @Inject(PLANTILLA_LEGAL_REPOSITORY)
    private readonly plantillas: PlantillaLegalRepositoryPort,
  ) {}

  async execute(id: number, activa: boolean): Promise<PlantillaLegalVista> {
    const plantilla = await this.plantillas.setActiva(id, activa);
    if (!plantilla) throw new PlantillaLegalNoEncontradaError();
    return plantilla;
  }
}

@Injectable()
export class ListarVariablesDocumentoUseCase {
  execute(): readonly VariableDocumento[] {
    return VARIABLES_DOCUMENTO;
  }
}
