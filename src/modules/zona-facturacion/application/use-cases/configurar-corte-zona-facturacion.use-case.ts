import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import { ZonaFacturacionNoEncontradaError } from '../../domain/errors/zona-facturacion.errors';
import {
  ZONA_FACTURACION_REPOSITORY,
  ZonaFacturacionRepositoryPort,
} from '../../domain/ports/zona-facturacion-repository.port';
import {
  CambiosCorteZona,
  ZonaFacturacionProps,
} from '../../domain/props/zona-facturacion.props';
import {
  ZONA_FACTURACION_CONFIG,
  ZonaFacturacionConfig,
} from '../ports/zona-facturacion-config.port';

export type ConfigurarCorteZonaFacturacionInput = {
  zonaId: number;
  usuarioId: number;
  cambios: CambiosCorteZona;
};

/**
 * Cambia la cobranza de una zona (modo, facturas vencidas, gracia y
 * reintentos). Lo que no llega no cambia.
 */
@Injectable()
export class ConfigurarCorteZonaFacturacionUseCase {
  constructor(
    @Inject(ZONA_FACTURACION_REPOSITORY)
    private readonly zonas: ZonaFacturacionRepositoryPort,
    @Inject(ZONA_FACTURACION_CONFIG)
    private readonly config: ZonaFacturacionConfig,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  async execute(
    input: ConfigurarCorteZonaFacturacionInput,
  ): Promise<ZonaFacturacionProps> {
    const zona = await this.zonas.findById(input.zonaId);
    if (!zona) throw new ZonaFacturacionNoEncontradaError();

    zona.configurarCorte(
      input.cambios,
      { plantillasCorteConfiguradas: this.config.plantillasCorteConfiguradas },
      input.usuarioId,
      this.reloj.ahora(),
    );
    await this.zonas.guardarCorte(zona);

    return zona.toPrimitives();
  }
}
