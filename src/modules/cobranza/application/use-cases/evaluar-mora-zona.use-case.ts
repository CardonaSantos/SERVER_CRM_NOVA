import { Inject, Injectable, Logger } from '@nestjs/common';
import { DomainError } from 'src/common/hexagonal/domain-error';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import {
  MENSAJERIA_CLIENTE,
  MensajeriaClienteFacadePort,
} from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.facade.port';
import { TipoComunicacion } from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';
import {
  ConfiguracionCorteZonaReadModel,
  ModoCorteZona,
} from 'src/modules/zona-facturacion/public/zona-facturacion.types';
import { CasoMoraEntity } from '../../domain/entities/caso-mora.entity';
import { MotivoCierreCasoMora } from '../../domain/enums/caso-mora.enum';
import { CobranzaPlantillaNoConfiguradaError } from '../../domain/errors/cobranza.errors';
import {
  CARTERA_MORA_QUERY,
  CarteraMoraQueryPort,
  ClienteElegibleMora,
} from '../../domain/ports/cartera-mora-query.port';
import {
  CASO_MORA_REPOSITORY,
  CasoMoraRepositoryPort,
} from '../../domain/ports/caso-mora-repository.port';
import {
  claveAvisoMora,
  esMoroso,
  SIN_DEUDA_VENCIDA,
  variablesAvisoMora,
} from '../../domain/policies/morosidad.policy';
import { motivoCierreEnEvaluacion } from '../../domain/policies/seguimiento-caso.policy';
import { COBRANZA_CONFIG, CobranzaConfig } from '../ports/cobranza-config.port';
import {
  ActualizarAvisosMoraService,
  codigoDeError,
  ErrorCobranza,
} from '../services/actualizar-avisos-mora.service';

const TAMANIO_BLOQUE = 200;

export type EvaluarMoraZonaInput = {
  zona: ConfiguracionCorteZonaReadModel;
  /** `YYYY-MM-DD` de la jornada. */
  fechaOperativa: string;
  /** false para parar cuanto antes (se perdió el candado o la ventana). */
  continuar: () => boolean;
};

export type EvaluarMoraZonaResult = {
  avisosActualizados: number;
  cerrados: Partial<Record<MotivoCierreCasoMora, number>>;
  evaluados: number;
  abiertos: number;
  errores: ErrorCobranza[];
  interrumpida: boolean;
};

/**
 * Evaluación diaria de la mora de una zona (§5.1): primero el resultado de
 * los avisos, luego cierra los casos que ya no siguen (pago, exclusión, ya no
 * elegible, cambio de modo) y abre uno por cada moroso sin caso, con su aviso
 * de mora en la misma transacción. En solo lista no se avisa: la gracia corre
 * desde hoy. Un error con un cliente se anota y se sigue.
 */
@Injectable()
export class EvaluarMoraZonaUseCase {
  private readonly logger = new Logger(EvaluarMoraZonaUseCase.name);

  constructor(
    @Inject(CASO_MORA_REPOSITORY)
    private readonly casos: CasoMoraRepositoryPort,
    @Inject(CARTERA_MORA_QUERY)
    private readonly cartera: CarteraMoraQueryPort,
    @Inject(MENSAJERIA_CLIENTE)
    private readonly mensajeria: MensajeriaClienteFacadePort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
    @Inject(COBRANZA_CONFIG) private readonly config: CobranzaConfig,
    @Inject(RELOJ) private readonly reloj: RelojPort,
    private readonly avisos: ActualizarAvisosMoraService,
  ) {}

  async execute(input: EvaluarMoraZonaInput): Promise<EvaluarMoraZonaResult> {
    const { zona } = input;
    const resultado: EvaluarMoraZonaResult = {
      avisosActualizados: 0,
      cerrados: {},
      evaluados: 0,
      abiertos: 0,
      errores: [],
      interrumpida: false,
    };
    if (zona.modoCorte === ModoCorteZona.DESACTIVADO) return resultado;

    const simula = zona.modoCorte === ModoCorteZona.SOLO_LISTA;
    const plantilla = this.config.plantillaAvisoMora;
    if (!simula && !plantilla) throw new CobranzaPlantillaNoConfiguradaError();

    const abiertos = await this.casos.abiertosDeZona(zona.zonaId);
    const avisos = await this.avisos.actualizar(abiertos);
    resultado.avisosActualizados = avisos.actualizados;
    resultado.errores.push(...avisos.errores);

    await this.cerrarLosQueNoSiguen(abiertos, input, simula, resultado);
    await this.abrirCasosNuevos(input, simula, plantilla, resultado);

    return resultado;
  }

  private async cerrarLosQueNoSiguen(
    abiertos: readonly CasoMoraEntity[],
    input: EvaluarMoraZonaInput,
    simula: boolean,
    resultado: EvaluarMoraZonaResult,
  ): Promise<void> {
    const cerrables = abiertos.filter((c) => c.admiteCierre);

    for (let i = 0; i < cerrables.length; i += TAMANIO_BLOQUE) {
      if (!input.continuar()) {
        resultado.interrumpida = true;
        return;
      }
      const bloque = cerrables.slice(i, i + TAMANIO_BLOQUE);
      const ids = bloque.map((c) => c.clienteId);
      const [situaciones, resumenes] = await Promise.all([
        this.cartera.situaciones(ids),
        this.cartera.resumenesMora(ids, input.fechaOperativa),
      ]);

      for (const caso of bloque) {
        const motivo = motivoCierreEnEvaluacion({
          caso,
          situacion: situaciones.get(caso.clienteId) ?? null,
          resumen: resumenes.get(caso.clienteId) ?? SIN_DEUDA_VENCIDA,
          zonaSimula: simula,
        });
        if (!motivo) continue;

        await this.anotarErrores(`caso-${caso.id}`, resultado, async () => {
          const estado = caso.estado;
          caso.cerrar({
            motivo,
            fecha: this.reloj.ahora(),
            usuarioId: null,
            comentario: null,
          });
          await this.casos.guardar(caso, estado);
          resultado.cerrados[motivo] = (resultado.cerrados[motivo] ?? 0) + 1;
        });
      }
    }
  }

  private async abrirCasosNuevos(
    input: EvaluarMoraZonaInput,
    simula: boolean,
    plantilla: string | null,
    resultado: EvaluarMoraZonaResult,
  ): Promise<void> {
    const { zona } = input;
    let despuesDeId = 0;

    for (;;) {
      if (!input.continuar()) {
        resultado.interrumpida = true;
        return;
      }
      const clientes = await this.cartera.clientesElegibles(zona.zonaId, {
        despuesDeId,
        limite: TAMANIO_BLOQUE,
      });
      if (clientes.length === 0) return;
      despuesDeId = clientes[clientes.length - 1].clienteId;

      const ids = clientes.map((c) => c.clienteId);
      const [conCaso, resumenes] = await Promise.all([
        this.casos.clientesConCasoAbierto(ids),
        this.cartera.resumenesMora(ids, input.fechaOperativa),
      ]);
      resultado.evaluados += clientes.length;

      for (const cliente of clientes) {
        const resumen = resumenes.get(cliente.clienteId);
        if (
          conCaso.has(cliente.clienteId) ||
          !resumen ||
          !esMoroso(resumen, zona.facturasVencidasCorte)
        ) {
          continue;
        }
        await this.anotarErrores(
          `cliente-${cliente.clienteId}`,
          resultado,
          async () => {
            const caso = CasoMoraEntity.abrir(
              {
                clienteId: cliente.clienteId,
                facturacionZonaId: zona.zonaId,
                ...resumen,
                umbral: zona.facturasVencidasCorte,
                diasGracia: zona.diasGraciaCorte,
                simulado: simula,
                fechaOperativa: input.fechaOperativa,
              },
              this.reloj.ahora(),
            );
            await this.abrir(caso, cliente, simula ? null : plantilla);
            resultado.abiertos++;
          },
        );
      }
    }
  }

  /** Caso y aviso juntos: si el aviso no se registra, el caso tampoco. */
  private abrir(
    caso: CasoMoraEntity,
    cliente: ClienteElegibleMora,
    plantilla: string | null,
  ): Promise<void> {
    return this.unidad.ejecutar(async () => {
      const guardado = await this.casos.crear(caso);
      if (!plantilla) return;

      await this.mensajeria.encolarComunicacion({
        claveIdempotencia: claveAvisoMora(guardado.id!),
        clienteId: guardado.clienteId,
        tipo: TipoComunicacion.AVISO_MORA,
        plantilla,
        variables: variablesAvisoMora({
          nombre: cliente.nombre,
          facturasVencidas: guardado.facturasVencidas,
          montoVencido: guardado.montoVencido,
          diasGracia: guardado.diasGraciaAplicados,
        }),
        casoMoraId: guardado.id,
      });
    });
  }

  private async anotarErrores(
    referencia: string,
    resultado: EvaluarMoraZonaResult,
    trabajo: () => Promise<void>,
  ): Promise<void> {
    try {
      await trabajo();
    } catch (error) {
      resultado.errores.push({ referencia, codigo: codigoDeError(error) });
      if (!(error instanceof DomainError)) {
        this.logger.error(`Mora sin evaluar: ${referencia}`, error);
      }
    }
  }
}
