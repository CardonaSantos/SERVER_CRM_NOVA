import { Inject, Injectable, Logger } from '@nestjs/common';
import { DomainError } from 'src/common/hexagonal/domain-error';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import { CasoMoraEntity } from '../../domain/entities/caso-mora.entity';
import {
  EstadoCasoMora,
  MotivoCierreCasoMora,
} from '../../domain/enums/caso-mora.enum';
import {
  CARTERA_MORA_QUERY,
  CarteraMoraQueryPort,
} from '../../domain/ports/cartera-mora-query.port';
import {
  CASO_MORA_REPOSITORY,
  CasoMoraRepositoryPort,
} from '../../domain/ports/caso-mora-repository.port';
import {
  motivoCierreSuspendido,
  periodoYaGenerado,
} from '../../domain/policies/reactivacion.policy';
import {
  AVISOS_OFICINA,
  AvisosOficinaPort,
} from '../ports/avisos-oficina.port';
import {
  COBRANZA_EVENTOS,
  CobranzaEventosPort,
} from '../ports/cobranza-eventos.port';
import {
  codigoDeError,
  ErrorCobranza,
} from '../services/actualizar-avisos-mora.service';

const TAMANIO_BLOQUE = 200;

export type ReconciliarSuspendidosInput = {
  /** `YYYY-MM-DD` de la jornada. */
  fechaOperativa: string;
  /** false para parar cuanto antes (se perdió el candado o la ventana). */
  continuar: () => boolean;
};

export type ReconciliarSuspendidosResult = {
  revisados: number;
  cerrados: Partial<Record<MotivoCierreCasoMora, number>>;
  /** Reconectados después de la generación y sin factura del periodo (C8). */
  sinFactura: number;
  errores: ErrorCobranza[];
  interrumpida: boolean;
};

type Reactivado = { clienteId: number; zonaId: number };

/**
 * Revisión diaria de los casos suspendidos (§5.4), de todas las zonas: cierra
 * los de clientes que la oficina reconectó (`REACTIVADO`) o que ya no son
 * clientes. Si a un reconectado ya le pasó la generación del mes sin factura,
 * avisa a la oficina (C8). El mensaje de reactivación no sale aquí (§5.6).
 */
@Injectable()
export class ReconciliarSuspendidosUseCase {
  private readonly logger = new Logger(ReconciliarSuspendidosUseCase.name);

  constructor(
    @Inject(CASO_MORA_REPOSITORY)
    private readonly casos: CasoMoraRepositoryPort,
    @Inject(CARTERA_MORA_QUERY)
    private readonly cartera: CarteraMoraQueryPort,
    @Inject(AVISOS_OFICINA) private readonly avisos: AvisosOficinaPort,
    @Inject(COBRANZA_EVENTOS)
    private readonly eventos: CobranzaEventosPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  async execute(
    input: ReconciliarSuspendidosInput,
  ): Promise<ReconciliarSuspendidosResult> {
    const resultado: ReconciliarSuspendidosResult = {
      revisados: 0,
      cerrados: {},
      sinFactura: 0,
      errores: [],
      interrumpida: false,
    };
    const suspendidos = await this.casos.suspendidos();
    const reactivados: Reactivado[] = [];

    for (let i = 0; i < suspendidos.length; i += TAMANIO_BLOQUE) {
      if (!input.continuar()) {
        resultado.interrumpida = true;
        break;
      }
      const bloque = suspendidos.slice(i, i + TAMANIO_BLOQUE);
      const situaciones = await this.cartera.situaciones(
        bloque.map((c) => c.clienteId),
      );
      for (const caso of bloque) {
        resultado.revisados++;
        const situacion = situaciones.get(caso.clienteId) ?? null;
        const motivo = motivoCierreSuspendido(situacion);
        if (!motivo) continue;

        const cerrado = await this.cerrar(caso, motivo, resultado);
        if (
          cerrado &&
          motivo === MotivoCierreCasoMora.REACTIVADO &&
          situacion?.facturacionZonaId
        ) {
          reactivados.push({
            clienteId: caso.clienteId,
            zonaId: situacion.facturacionZonaId,
          });
        }
      }
    }

    await this.avisarSinFactura(reactivados, input.fechaOperativa, resultado);
    return resultado;
  }

  private async cerrar(
    caso: CasoMoraEntity,
    motivo: MotivoCierreCasoMora,
    resultado: ReconciliarSuspendidosResult,
  ): Promise<boolean> {
    try {
      caso.cerrarSuspendido(motivo, this.reloj.ahora());
      await this.casos.guardar(caso, EstadoCasoMora.SUSPENDIDO);
    } catch (error) {
      resultado.errores.push({
        referencia: `caso-${caso.id}`,
        codigo: codigoDeError(error),
      });
      if (!(error instanceof DomainError)) {
        this.logger.error(`Suspendido sin revisar: caso-${caso.id}`, error);
      }
      return false;
    }
    resultado.cerrados[motivo] = (resultado.cerrados[motivo] ?? 0) + 1;
    this.eventos.casoCambiado({ casoId: caso.id!, clienteId: caso.clienteId });
    return true;
  }

  private async avisarSinFactura(
    reactivados: readonly Reactivado[],
    fechaOperativa: string,
    resultado: ReconciliarSuspendidosResult,
  ): Promise<void> {
    if (reactivados.length === 0) return;
    const ciclos = await this.cartera.ciclosFacturacion([
      ...new Set(reactivados.map((r) => r.zonaId)),
    ]);
    const pendientes = reactivados.flatMap((r) => {
      const ciclo = ciclos.get(r.zonaId);
      const periodo = ciclo && periodoYaGenerado(ciclo, fechaOperativa);
      return periodo ? [{ clienteId: r.clienteId, periodo }] : [];
    });
    if (pendientes.length === 0) return;

    const conFactura = await this.cartera.clientesConFactura(pendientes);
    for (const p of pendientes) {
      if (conFactura.has(p.clienteId)) continue;
      resultado.sinFactura++;
      await this.avisos.reactivadoSinFactura(p);
    }
  }
}
