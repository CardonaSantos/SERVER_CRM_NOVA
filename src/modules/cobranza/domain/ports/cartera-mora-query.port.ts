import { AccesoPppoeCorte } from '../policies/cuenta-corte.policy';
import { CicloFacturacionZona } from '../policies/reactivacion.policy';
import { ResumenMora } from '../policies/morosidad.policy';
import { SituacionCobranzaCliente } from '../policies/seguimiento-caso.policy';

export const CARTERA_MORA_QUERY = Symbol('CARTERA_MORA_QUERY');

export type ClienteElegibleMora = {
  clienteId: number;
  /** Para el aviso de mora. */
  nombre: string;
};

export type ClienteParaCorte = {
  empresaId: number;
  /** Para el aviso de suspensión. */
  nombre: string;
};

/** Lecturas de clientes, facturas y cuentas PPPoE que la cobranza necesita. */
export interface CarteraMoraQueryPort {
  /**
   * Clientes de la zona que se evalúan (§3.2: no eliminados, no
   * desinstalados, activos y sin exclusión), por id ascendente desde
   * `despuesDeId`, de a `limite`.
   */
  clientesElegibles(
    zonaId: number,
    pagina: { despuesDeId: number; limite: number },
  ): Promise<ClienteElegibleMora[]>;

  /**
   * Deuda vencida de cada cliente en todas sus zonas a la fecha (Guatemala).
   * Un cliente sin facturas vencidas no aparece en el mapa.
   */
  resumenesMora(
    clienteIds: readonly number[],
    fechaOperativa: string,
  ): Promise<Map<number, ResumenMora>>;

  /** Situación de cada cliente; uno que no existe no aparece. */
  situaciones(
    clienteIds: readonly number[],
  ): Promise<Map<number, SituacionCobranzaCliente>>;

  /** Un cliente que no existe no aparece. */
  clientesParaCorte(
    clienteIds: readonly number[],
  ): Promise<Map<number, ClienteParaCorte>>;

  /** Días de generación y de pago de cada zona; una eliminada no aparece. */
  ciclosFacturacion(
    zonaIds: readonly number[],
  ): Promise<Map<number, CicloFacturacionZona>>;

  /** De esos clientes, los que tienen alguna factura de su periodo. */
  clientesConFactura(
    pares: ReadonlyArray<{ clienteId: number; periodo: string }>,
  ): Promise<Set<number>>;

  /**
   * Accesos PPPoE vigentes de cada cliente (pendiente, configurando, activo o
   * suspendido) con su cuenta y el router de su homologación.
   */
  accesosPppoe(
    clienteIds: readonly number[],
  ): Promise<Map<number, AccesoPppoeCorte[]>>;
}
