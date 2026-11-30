import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import {
  ConfiguracionCorteZonaReadModel,
  ModoCorteZona,
} from 'src/modules/zona-facturacion/public/zona-facturacion.types';
import { LoteCorteEntity } from '../../domain/entities/lote-corte.entity';
import { RenglonCorteEntity } from '../../domain/entities/renglon-corte.entity';
import { EstadoCasoMora } from '../../domain/enums/caso-mora.enum';
import {
  EstadoLoteCorte,
  EstadoRenglonCorte,
  ModoLoteCorte,
  OrigenLoteCorte,
} from '../../domain/enums/lote-corte.enum';
import {
  CARTERA_MORA_QUERY,
  CarteraMoraQueryPort,
} from '../../domain/ports/cartera-mora-query.port';
import {
  CASO_MORA_REPOSITORY,
  CasoMoraRepositoryPort,
} from '../../domain/ports/caso-mora-repository.port';
import {
  LOTE_CORTE_REPOSITORY,
  LoteCorteRepositoryPort,
} from '../../domain/ports/lote-corte-repository.port';
import { resolverCuentaDeCorte } from '../../domain/policies/cuenta-corte.policy';
import {
  COBRANZA_EVENTOS,
  CobranzaEventosPort,
} from '../ports/cobranza-eventos.port';
import {
  ActualizarAvisosMoraService,
  ErrorCobranza,
} from '../services/actualizar-avisos-mora.service';

export type ArmarLoteCorteInput = {
  zona: ConfiguracionCorteZonaReadModel;
  /** `YYYY-MM-DD` de la jornada. */
  fechaOperativa: string;
};

export type ArmarLoteCorteResult = {
  resultado: 'ARMADO' | 'YA_ARMADO' | 'SIN_CASOS';
  loteId: number | null;
  modo: ModoLoteCorte | null;
  estado: EstadoLoteCorte | null;
  renglones: Partial<Record<EstadoRenglonCorte, number>>;
  avisosActualizados: number;
  errores: ErrorCobranza[];
};

/**
 * Lote del día de la zona (§5.3) con los casos cuya gracia terminó: un
 * renglón por caso con su cuenta PPPoE vigente. En solo lista es una
 * simulación que nace completada; en real espera aprobación (o nace
 * aprobado en automático). Este paso no corta a nadie: la ejecución es
 * aparte. Un lote de la jornada por zona y día.
 */
@Injectable()
export class ArmarLoteCorteUseCase {
  constructor(
    @Inject(CASO_MORA_REPOSITORY)
    private readonly casos: CasoMoraRepositoryPort,
    @Inject(LOTE_CORTE_REPOSITORY)
    private readonly lotes: LoteCorteRepositoryPort,
    @Inject(CARTERA_MORA_QUERY)
    private readonly cartera: CarteraMoraQueryPort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
    @Inject(COBRANZA_EVENTOS)
    private readonly eventos: CobranzaEventosPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
    private readonly avisos: ActualizarAvisosMoraService,
  ) {}

  async execute(input: ArmarLoteCorteInput): Promise<ArmarLoteCorteResult> {
    const { zona, fechaOperativa } = input;
    const resultado: ArmarLoteCorteResult = {
      resultado: 'SIN_CASOS',
      loteId: null,
      modo: null,
      estado: null,
      renglones: {},
      avisosActualizados: 0,
      errores: [],
    };
    if (zona.modoCorte === ModoCorteZona.DESACTIVADO) return resultado;

    const abiertos = await this.casos.abiertosDeZona(zona.zonaId);
    const avisos = await this.avisos.actualizar(abiertos);
    resultado.avisosActualizados = avisos.actualizados;
    resultado.errores.push(...avisos.errores);

    if (await this.lotes.existeLoteDeJornada(zona.zonaId, fechaOperativa)) {
      return { ...resultado, resultado: 'YA_ARMADO' };
    }

    const simula = zona.modoCorte === ModoCorteZona.SOLO_LISTA;
    const listos = abiertos.filter(
      (c) => c.listoParaLote(fechaOperativa) && c.simulado === simula,
    );
    if (listos.length === 0) return resultado;

    const ahora = this.reloj.ahora();
    const modo = simula ? ModoLoteCorte.SIMULACION : ModoLoteCorte.REAL;
    const accesos = await this.cartera.accesosPppoe(
      listos.map((c) => c.clienteId),
    );
    const renglones = listos.map((caso) =>
      RenglonCorteEntity.armar(
        {
          caso,
          cuenta: resolverCuentaDeCorte(accesos.get(caso.clienteId) ?? []),
          modo,
        },
        ahora,
      ),
    );
    const lote = LoteCorteEntity.armar(
      {
        facturacionZonaId: zona.zonaId,
        fechaOperativa,
        origen: OrigenLoteCorte.CRON,
        modo,
        automatico: zona.modoCorte === ModoCorteZona.AUTOMATICO,
        creadoPorId: null,
      },
      renglones,
      ahora,
    );

    const { loteId } = await this.unidad.ejecutar(async () => {
      const creado = await this.lotes.crear(lote, renglones);
      for (const [i, renglon] of renglones.entries()) {
        if (!renglon.ocupaAlCaso) continue;
        const caso = listos[i];
        caso.pasarACola(fechaOperativa, ahora);
        await this.casos.guardar(caso, EstadoCasoMora.ABIERTO);
      }
      return creado;
    });
    this.eventos.loteCambiado({ loteId });

    for (const r of renglones) {
      resultado.renglones[r.estado] = (resultado.renglones[r.estado] ?? 0) + 1;
    }
    return {
      ...resultado,
      resultado: 'ARMADO',
      loteId,
      modo,
      estado: lote.estado,
    };
  }
}
