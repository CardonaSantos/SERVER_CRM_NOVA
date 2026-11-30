import { Inject, Injectable, Logger } from '@nestjs/common';
import { DomainError } from 'src/common/hexagonal/domain-error';
import { fechaNegocioDe } from 'src/common/reloj/fecha-negocio';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
import {
  MENSAJERIA_CLIENTE,
  MensajeriaClienteFacadePort,
} from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.facade.port';
import { EstadoComunicacion } from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';
import { CasoMoraEntity } from '../../domain/entities/caso-mora.entity';
import {
  EstadoAvisoMora,
  EstadoCasoMora,
} from '../../domain/enums/caso-mora.enum';
import {
  CASO_MORA_REPOSITORY,
  CasoMoraRepositoryPort,
} from '../../domain/ports/caso-mora-repository.port';
import { claveAvisoMora } from '../../domain/policies/morosidad.policy';

/** Un elemento que falló en un proceso de fondo: solo ids y códigos. */
export type ErrorCobranza = { referencia: string; codigo: string };

export const AVISO_SIN_REGISTRO = 'COBRANZA_AVISO_SIN_REGISTRO';
export const AVISO_FALLIDO = 'COBRANZA_AVISO_FALLIDO';

/** El código estable de un error, o uno genérico si no es de negocio. */
export function codigoDeError(error: unknown): string {
  return error instanceof DomainError ? error.codigo : 'ERROR_INTERNO';
}

/**
 * Lee en qué quedó el aviso de mora de cada caso pendiente y fija desde
 * cuándo se puede cortar (§5.2): enviado, desde el envío; no entregable o sin
 * confirmar, desde el primer intento (C5). Mensajería no conoce a cobranza.
 */
@Injectable()
export class ActualizarAvisosMoraService {
  private readonly logger = new Logger(ActualizarAvisosMoraService.name);

  constructor(
    @Inject(CASO_MORA_REPOSITORY)
    private readonly casos: CasoMoraRepositoryPort,
    @Inject(MENSAJERIA_CLIENTE)
    private readonly mensajeria: MensajeriaClienteFacadePort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  /** Actualiza en sitio los casos recibidos; devuelve cuántos cambiaron. */
  async actualizar(
    casos: readonly CasoMoraEntity[],
  ): Promise<{ actualizados: number; errores: ErrorCobranza[] }> {
    let actualizados = 0;
    const errores: ErrorCobranza[] = [];

    for (const caso of casos) {
      if (
        caso.estado !== EstadoCasoMora.ABIERTO ||
        caso.estadoAviso !== EstadoAvisoMora.PENDIENTE
      ) {
        continue;
      }
      const referencia = `caso-${caso.id}`;
      try {
        const cambio = await this.leerAviso(caso);
        if (cambio === 'SIN_REGISTRO' || cambio === 'FALLIDO') {
          errores.push({
            referencia,
            codigo: cambio === 'FALLIDO' ? AVISO_FALLIDO : AVISO_SIN_REGISTRO,
          });
          continue;
        }
        if (cambio === 'SIN_CAMBIO') continue;

        await this.casos.guardar(caso, EstadoCasoMora.ABIERTO);
        actualizados++;
      } catch (error) {
        errores.push({ referencia, codigo: codigoDeError(error) });
        if (!(error instanceof DomainError)) {
          this.logger.error(`Aviso del caso ${caso.id} sin actualizar`, error);
        }
      }
    }

    return { actualizados, errores };
  }

  private async leerAviso(
    caso: CasoMoraEntity,
  ): Promise<'ACTUALIZADO' | 'SIN_CAMBIO' | 'SIN_REGISTRO' | 'FALLIDO'> {
    const aviso = await this.mensajeria.obtenerEstadoComunicacion(
      claveAvisoMora(caso.id!),
    );
    if (!aviso) return 'SIN_REGISTRO';

    const ahora = this.reloj.ahora();
    switch (aviso.estado) {
      case EstadoComunicacion.ENVIADA: {
        const enviadaEn = aviso.enviadaEn ?? aviso.primerIntentoEn ?? ahora;
        caso.registrarAvisoEnviado(enviadaEn, fechaNegocioDe(enviadaEn), ahora);
        return 'ACTUALIZADO';
      }
      // Sin confirmar: no se sabe si llegó y no se reenvía; cuenta como no entregado.
      case EstadoComunicacion.NO_ENTREGABLE:
      case EstadoComunicacion.SIN_CONFIRMAR: {
        const intento = aviso.primerIntentoEn ?? aviso.programadaPara;
        caso.registrarAvisoNoEntregable(
          intento,
          fechaNegocioDe(intento),
          ahora,
        );
        return 'ACTUALIZADO';
      }
      // Plantilla faltante u otro fallo sin reintento: nadie se corta sin aviso.
      case EstadoComunicacion.FALLIDA:
        return 'FALLIDO';
      default:
        return 'SIN_CAMBIO';
    }
  }
}
