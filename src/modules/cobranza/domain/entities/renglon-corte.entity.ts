import {
  CodigoRenglonCorte,
  EstadoRenglonCorte,
  ModoLoteCorte,
} from '../enums/lote-corte.enum';
import { CobranzaLoteInvalidoError } from '../errors/cobranza.errors';
import { CuentaDeCorte } from '../policies/cuenta-corte.policy';
import { RenglonCorteProps } from '../props/lote-corte.props';
import { CasoMoraEntity } from './caso-mora.entity';

const MENSAJES: Record<CodigoRenglonCorte, string> = {
  [CodigoRenglonCorte.CUENTA_AMBIGUA]:
    'El cliente tiene más de un acceso PPPoE activo.',
  [CodigoRenglonCorte.CUENTA_NO_ACTIVA]:
    'El acceso o la cuenta PPPoE del cliente no está activa.',
  [CodigoRenglonCorte.SIN_CUENTA_PPPOE]:
    'El cliente no tiene cuenta PPPoE: solo se reporta.',
};

/** Un cliente dentro de un lote de corte. */
export class RenglonCorteEntity {
  private constructor(private props: RenglonCorteProps) {}

  /**
   * Renglón para un caso listo: con cuenta cortable queda por cortar (o
   * simulado); sin cuenta solo se reporta; con cuenta ambigua o no activa no
   * aplica. Copia la deuda y si el aviso no llegó.
   */
  static armar(
    input: { caso: CasoMoraEntity; cuenta: CuentaDeCorte; modo: ModoLoteCorte },
    ahora: Date,
  ): RenglonCorteEntity {
    const { caso, cuenta, modo } = input;
    if (caso.id === null) {
      throw new CobranzaLoteInvalidoError('El caso de mora no está guardado.');
    }

    const base: RenglonCorteProps = {
      id: null,
      loteCorteId: null,
      casoMoraId: caso.id,
      clienteId: caso.clienteId,
      accesoInternetId: null,
      cuentaPppoeId: null,
      mikrotikRouterId: null,
      estado: EstadoRenglonCorte.PENDIENTE,
      facturasVencidas: caso.facturasVencidas,
      montoVencido: caso.montoVencido,
      sinAviso: caso.sinAviso,
      intentos: 0,
      pppoeOperacionId: null,
      errorCodigo: null,
      errorMensaje: null,
      excluidoPorId: null,
      excluidoEn: null,
      motivoExclusion: null,
      creadoEn: new Date(ahora),
      actualizadoEn: new Date(ahora),
    };

    if (cuenta.resultado === 'SIN_CUENTA') {
      return new RenglonCorteEntity({
        ...base,
        estado: EstadoRenglonCorte.SIN_CUENTA_PPPOE,
        ...error(CodigoRenglonCorte.SIN_CUENTA_PPPOE),
      });
    }

    const acceso = cuenta.acceso;
    const conCuenta = {
      ...base,
      accesoInternetId: acceso?.accesoInternetId ?? null,
      cuentaPppoeId: acceso?.cuentaPppoeId ?? null,
      mikrotikRouterId: acceso?.mikrotikRouterId ?? null,
    };

    if (cuenta.resultado === 'NO_APLICA') {
      return new RenglonCorteEntity({
        ...conCuenta,
        estado: EstadoRenglonCorte.OMITIDO_NO_APLICA,
        ...error(cuenta.codigo),
      });
    }

    return new RenglonCorteEntity({
      ...conCuenta,
      estado:
        modo === ModoLoteCorte.SIMULACION
          ? EstadoRenglonCorte.SIMULADO
          : EstadoRenglonCorte.PENDIENTE,
    });
  }

  static hydrate(props: RenglonCorteProps): RenglonCorteEntity {
    if (props.id !== null && (!Number.isInteger(props.id) || props.id <= 0)) {
      throw new CobranzaLoteInvalidoError();
    }
    return new RenglonCorteEntity({ ...props });
  }

  /** Por cortar o simulado: su caso pasa a la cola y no vuelve a listarse. */
  get ocupaAlCaso(): boolean {
    return (
      this.props.estado === EstadoRenglonCorte.PENDIENTE ||
      this.props.estado === EstadoRenglonCorte.SIMULADO
    );
  }

  get porCortar(): boolean {
    return this.props.estado === EstadoRenglonCorte.PENDIENTE;
  }

  get casoMoraId(): number {
    return this.props.casoMoraId;
  }

  get estado(): EstadoRenglonCorte {
    return this.props.estado;
  }

  toPrimitives(): RenglonCorteProps {
    return {
      ...this.props,
      excluidoEn: this.props.excluidoEn && new Date(this.props.excluidoEn),
      creadoEn: new Date(this.props.creadoEn),
      actualizadoEn: new Date(this.props.actualizadoEn),
    };
  }
}

function error(codigo: CodigoRenglonCorte) {
  return { errorCodigo: codigo, errorMensaje: MENSAJES[codigo] };
}
