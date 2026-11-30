import {
  EstadoLoteCorte,
  ModoLoteCorte,
  OrigenLoteCorte,
} from '../enums/lote-corte.enum';
import { CobranzaLoteInvalidoError } from '../errors/cobranza.errors';
import { ArmarLoteCorteProps, LoteCorteProps } from '../props/lote-corte.props';
import { RenglonCorteEntity } from './renglon-corte.entity';

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Lista de clientes a cortar en una zona y fecha. La simulación nace
 * completada; en real, sin nada por cortar también; con algo por cortar
 * espera aprobación, salvo en zonas automáticas, donde nace aprobado.
 */
export class LoteCorteEntity {
  private constructor(private props: LoteCorteProps) {}

  static armar(
    input: ArmarLoteCorteProps,
    renglones: readonly RenglonCorteEntity[],
    ahora: Date,
  ): LoteCorteEntity {
    if (
      !Number.isInteger(input.facturacionZonaId) ||
      input.facturacionZonaId <= 0 ||
      !FORMATO_FECHA.test(input.fechaOperativa)
    ) {
      throw new CobranzaLoteInvalidoError();
    }
    if (renglones.length === 0) {
      throw new CobranzaLoteInvalidoError(
        'Un lote de corte necesita al menos un cliente.',
      );
    }
    if (input.origen === OrigenLoteCorte.MANUAL && !input.creadoPorId) {
      throw new CobranzaLoteInvalidoError(
        'Un lote manual necesita a quien lo crea.',
      );
    }

    const hayPorCortar = renglones.some((r) => r.porCortar);
    const estado =
      input.modo === ModoLoteCorte.SIMULACION || !hayPorCortar
        ? EstadoLoteCorte.COMPLETADO
        : input.automatico
          ? EstadoLoteCorte.APROBADO
          : EstadoLoteCorte.PENDIENTE_APROBACION;

    return new LoteCorteEntity({
      id: null,
      facturacionZonaId: input.facturacionZonaId,
      fechaOperativa: input.fechaOperativa,
      origen: input.origen,
      modo: input.modo,
      estado,
      creadoPorId: input.creadoPorId,
      aprobadoPorId: null,
      aprobadoEn: estado === EstadoLoteCorte.APROBADO ? new Date(ahora) : null,
      ejecutadoPorId: null,
      ejecucionIniciadaEn: null,
      ejecucionTerminadaEn: null,
      canceladoPorId: null,
      canceladoEn: null,
      motivoCancelacion: null,
      creadoEn: new Date(ahora),
      actualizadoEn: new Date(ahora),
    });
  }

  static hydrate(props: LoteCorteProps): LoteCorteEntity {
    if (props.id !== null && (!Number.isInteger(props.id) || props.id <= 0)) {
      throw new CobranzaLoteInvalidoError();
    }
    return new LoteCorteEntity({ ...props });
  }

  get id(): number | null {
    return this.props.id;
  }

  get estado(): EstadoLoteCorte {
    return this.props.estado;
  }

  get modo(): ModoLoteCorte {
    return this.props.modo;
  }

  toPrimitives(): LoteCorteProps {
    const copia = (f: Date | null) => f && new Date(f);
    return {
      ...this.props,
      aprobadoEn: copia(this.props.aprobadoEn),
      ejecucionIniciadaEn: copia(this.props.ejecucionIniciadaEn),
      ejecucionTerminadaEn: copia(this.props.ejecucionTerminadaEn),
      canceladoEn: copia(this.props.canceladoEn),
      creadoEn: new Date(this.props.creadoEn),
      actualizadoEn: new Date(this.props.actualizadoEn),
    };
  }
}
