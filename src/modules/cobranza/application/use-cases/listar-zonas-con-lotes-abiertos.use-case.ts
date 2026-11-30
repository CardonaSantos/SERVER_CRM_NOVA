import { Inject, Injectable } from '@nestjs/common';
import {
  LOTE_CORTE_REPOSITORY,
  LoteCorteRepositoryPort,
} from '../../domain/ports/lote-corte-repository.port';

/** Zonas con algún lote sin terminar, aunque ya no corten. */
@Injectable()
export class ListarZonasConLotesAbiertosUseCase {
  constructor(
    @Inject(LOTE_CORTE_REPOSITORY)
    private readonly lotes: LoteCorteRepositoryPort,
  ) {}

  execute(): Promise<number[]> {
    return this.lotes.zonasConLotesAbiertos();
  }
}
