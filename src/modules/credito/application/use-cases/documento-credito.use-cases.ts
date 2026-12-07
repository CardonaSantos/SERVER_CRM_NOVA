import { Inject, Injectable } from '@nestjs/common';

import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';

import { TipoPlantillaLegal } from '../../domain/enums/credito.enum';
import {
  CreditoContratoNoEncontradoError,
  CreditoContratoYaExisteError,
  CreditoNoEncontradoError,
  PlantillaLegalInactivaError,
  PlantillaLegalNoEncontradaError,
  PlantillaLegalNoEsContratoError,
  PlantillaLegalVariablesDesconocidasError,
} from '../../domain/errors/credito.errors';
import {
  construirVariables,
  renderizarPlantilla,
} from '../../domain/policies/documento-credito.policy';
import {
  CONTRATO_REPOSITORY,
  ContratoRepositoryPort,
} from '../../domain/ports/contrato-repository.port';
import {
  DOCUMENTO_CREDITO_QUERY,
  DocumentoCreditoQueryPort,
} from '../../domain/ports/documento-credito-query.port';
import {
  PLANTILLA_LEGAL_REPOSITORY,
  PlantillaLegalRepositoryPort,
} from '../../domain/ports/plantilla-legal-repository.port';
import {
  ContratoVista,
  DocumentoGenerado,
} from '../../domain/read-models/documento.read-model';

/** Rellena una plantilla con los datos del crédito, sin guardar nada. */
@Injectable()
export class GenerarDocumentoCreditoUseCase {
  constructor(
    @Inject(PLANTILLA_LEGAL_REPOSITORY)
    private readonly plantillas: PlantillaLegalRepositoryPort,
    @Inject(DOCUMENTO_CREDITO_QUERY)
    private readonly datos: DocumentoCreditoQueryPort,
  ) {}

  async execute(
    creditoId: number,
    plantillaId: number,
  ): Promise<DocumentoGenerado & { activa: boolean }> {
    const plantilla = await this.plantillas.findById(plantillaId);
    if (!plantilla) throw new PlantillaLegalNoEncontradaError();
    const datos = await this.datos.datosParaDocumento(creditoId);
    if (!datos) throw new CreditoNoEncontradoError();

    const { texto, sinResolver } = renderizarPlantilla(
      plantilla.contenido,
      construirVariables(datos),
    );
    return {
      plantilla: {
        id: plantilla.id,
        tipo: plantilla.tipo,
        nombre: plantilla.nombre,
        version: plantilla.version,
      },
      activa: plantilla.activa,
      creditoId,
      texto,
      sinResolver,
    };
  }
}

@Injectable()
export class ObtenerContratoCreditoUseCase {
  constructor(
    @Inject(CONTRATO_REPOSITORY)
    private readonly contratos: ContratoRepositoryPort,
  ) {}

  /** `null` si el crédito existe pero aún no tiene contrato. */
  async execute(creditoId: number): Promise<ContratoVista | null> {
    const contrato = await this.contratos.findByCredito(creditoId);
    if (contrato) return contrato;
    if (!(await this.contratos.creditoExiste(creditoId))) {
      throw new CreditoNoEncontradoError();
    }
    return null;
  }
}

/** Guarda una copia del texto: cambiar la plantilla después no cambia el contrato. */
@Injectable()
export class CrearContratoCreditoUseCase {
  constructor(
    private readonly generar: GenerarDocumentoCreditoUseCase,
    @Inject(CONTRATO_REPOSITORY)
    private readonly contratos: ContratoRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO) private readonly unidad: UnidadDeTrabajoPort,
  ) {}

  execute(creditoId: number, plantillaId: number): Promise<ContratoVista> {
    return this.unidad.ejecutar(async () => {
      await this.contratos.bloquearCredito(creditoId);
      const documento = await this.generar.execute(creditoId, plantillaId);
      if (documento.plantilla.tipo !== TipoPlantillaLegal.CONTRATO) {
        throw new PlantillaLegalNoEsContratoError();
      }
      if (!documento.activa) throw new PlantillaLegalInactivaError();
      if (documento.sinResolver.length > 0) {
        throw new PlantillaLegalVariablesDesconocidasError(
          documento.sinResolver,
        );
      }
      if (await this.contratos.findByCredito(creditoId)) {
        throw new CreditoContratoYaExisteError();
      }
      return this.contratos.create(
        creditoId,
        documento.texto,
        documento.plantilla.version,
      );
    });
  }
}

@Injectable()
export class EliminarContratoCreditoUseCase {
  constructor(
    @Inject(CONTRATO_REPOSITORY)
    private readonly contratos: ContratoRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO) private readonly unidad: UnidadDeTrabajoPort,
  ) {}

  async execute(creditoId: number): Promise<void> {
    await this.unidad.ejecutar(async () => {
      if (!(await this.contratos.creditoExiste(creditoId))) {
        throw new CreditoNoEncontradoError();
      }
      if (!(await this.contratos.deleteByCredito(creditoId))) {
        throw new CreditoContratoNoEncontradoError();
      }
    });
  }
}
