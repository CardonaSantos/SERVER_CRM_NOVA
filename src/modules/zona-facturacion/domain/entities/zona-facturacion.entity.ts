import { ModoCorteZona } from '../enums/modo-corte-zona.enum';
import {
  ZonaFacturacionEliminadaError,
  ZonaFacturacionInvalidaError,
} from '../errors/zona-facturacion.errors';
import {
  exigirRequisitosModoCorte,
  validarCambioModoCorte,
} from '../policies/modo-corte.policy';
import {
  CambiosCorteZona,
  ConfigurarZonaFacturacionProps,
  CrearZonaFacturacionProps,
  ZonaFacturacionProps,
} from '../props/zona-facturacion.props';

const DIAS = {
  diaGeneracionFactura: 'El día de generación de factura',
  diaPago: 'El día de pago',
  diaRecordatorio: 'El día del primer recordatorio',
  diaSegundoRecordatorio: 'El día del segundo recordatorio',
} as const;

const MAXIMO_FACTURAS_VENCIDAS_CORTE = 12;
const MAXIMO_DIAS_GRACIA_CORTE = 30;
const MAXIMO_REINTENTOS_CORTE = 10;
const REINTENTOS_CORTE_POR_DEFECTO = 3;

export class ZonaFacturacionEntity {
  private constructor(private props: ZonaFacturacionProps) {}

  static create(
    input: CrearZonaFacturacionProps,
    ahora: Date,
  ): ZonaFacturacionEntity {
    const datos = normalizar(input);
    validar(datos);

    return new ZonaFacturacionEntity({
      ...input,
      ...datos,
      modoCorte: ModoCorteZona.DESACTIVADO,
      facturasVencidasCorte: null,
      diasGraciaCorte: null,
      maxReintentosCorte: REINTENTOS_CORTE_POR_DEFECTO,
      corteConfiguradoPorId: null,
      corteConfiguradoEn: null,
      modoCorteDesde: null,
      id: null,
      creadoEn: new Date(ahora),
      actualizadoEn: new Date(ahora),
      eliminadoEn: null,
      eliminadoPorId: null,
    });
  }

  /** No aplica reglas de captura: los registros anteriores deben poder leerse. */
  static hydrate(props: ZonaFacturacionProps): ZonaFacturacionEntity {
    if (props.id !== null && (!Number.isInteger(props.id) || props.id <= 0)) {
      throw new ZonaFacturacionInvalidaError('La zona no es válida.');
    }
    return new ZonaFacturacionEntity({ ...props });
  }

  /** Solo se validan los datos que cambian. */
  configurar(cambios: ConfigurarZonaFacturacionProps, fecha: Date): void {
    this.asegurarActiva();

    const datos = normalizar(sinIndefinidos(cambios));
    validar(datos);

    this.props = {
      ...this.props,
      ...datos,
      actualizadoEn: new Date(fecha),
    };
  }

  /**
   * Cambia la cobranza de la zona: modo, facturas vencidas, gracia y
   * reintentos. El modo sube de a un escalón y cada modo exige sus requisitos.
   */
  configurarCorte(
    cambios: CambiosCorteZona,
    requisitos: { plantillasCorteConfiguradas: boolean },
    usuarioId: number,
    fecha: Date,
  ): void {
    this.asegurarActiva();
    validarCorte(cambios);

    const nuevo = { ...this.props, ...sinIndefinidos(cambios) };
    validarCambioModoCorte(this.props.modoCorte, nuevo.modoCorte, {
      modoDesde: this.props.modoCorteDesde,
      fecha,
    });
    exigirRequisitosModoCorte(nuevo, requisitos.plantillasCorteConfiguradas);

    this.props = {
      ...nuevo,
      corteConfiguradoPorId: usuarioId,
      corteConfiguradoEn: new Date(fecha),
      modoCorteDesde:
        nuevo.modoCorte === this.props.modoCorte
          ? this.props.modoCorteDesde
          : new Date(fecha),
      actualizadoEn: new Date(fecha),
    };
  }

  /** Borrado lógico. Que no tenga clientes ni facturas lo verifica el caso de uso. */
  eliminar(usuarioId: number, fecha: Date): void {
    this.asegurarActiva();

    this.props.eliminadoEn = new Date(fecha);
    this.props.eliminadoPorId = usuarioId;
    this.props.actualizadoEn = new Date(fecha);
  }

  asegurarActiva(): void {
    if (this.isEliminada) throw new ZonaFacturacionEliminadaError();
  }

  get id(): number | null {
    return this.props.id;
  }

  get isEliminada(): boolean {
    return this.props.eliminadoEn !== null;
  }

  toPrimitives(): ZonaFacturacionProps {
    return {
      ...this.props,
      creadoEn: new Date(this.props.creadoEn),
      actualizadoEn: new Date(this.props.actualizadoEn),
      eliminadoEn: this.props.eliminadoEn && new Date(this.props.eliminadoEn),
      corteConfiguradoEn:
        this.props.corteConfiguradoEn &&
        new Date(this.props.corteConfiguradoEn),
      modoCorteDesde:
        this.props.modoCorteDesde && new Date(this.props.modoCorteDesde),
    };
  }
}

function sinIndefinidos<T extends object>(datos: T): T {
  return Object.fromEntries(
    Object.entries(datos).filter(([, valor]) => valor !== undefined),
  ) as T;
}

function normalizar<T extends ConfigurarZonaFacturacionProps>(datos: T): T {
  return typeof datos.nombre === 'string'
    ? { ...datos, nombre: datos.nombre.trim() }
    : datos;
}

function validar(datos: ConfigurarZonaFacturacionProps): void {
  if (datos.nombre !== undefined && !datos.nombre) {
    throw new ZonaFacturacionInvalidaError(
      'El nombre de la zona es requerido.',
    );
  }

  for (const [campo, etiqueta] of Object.entries(DIAS)) {
    const dia = datos[campo as keyof typeof DIAS];
    if (dia === undefined) continue;

    if (!estaEntre(dia, 31)) {
      throw new ZonaFacturacionInvalidaError(
        `${etiqueta} debe estar entre 1 y 31.`,
      );
    }
  }
}

function validarCorte(cambios: CambiosCorteZona): void {
  const { modoCorte, facturasVencidasCorte, diasGraciaCorte } = cambios;
  if (
    modoCorte !== undefined &&
    !Object.values(ModoCorteZona).includes(modoCorte)
  ) {
    throw new ZonaFacturacionInvalidaError('El modo de corte no existe.');
  }
  if (
    facturasVencidasCorte != null &&
    !estaEntre(facturasVencidasCorte, MAXIMO_FACTURAS_VENCIDAS_CORTE)
  ) {
    throw new ZonaFacturacionInvalidaError(
      `Las facturas vencidas para el corte deben estar entre 1 y ${MAXIMO_FACTURAS_VENCIDAS_CORTE}.`,
    );
  }
  if (
    diasGraciaCorte != null &&
    !(
      Number.isInteger(diasGraciaCorte) &&
      diasGraciaCorte >= 0 &&
      diasGraciaCorte <= MAXIMO_DIAS_GRACIA_CORTE
    )
  ) {
    throw new ZonaFacturacionInvalidaError(
      `Los días de gracia deben estar entre 0 y ${MAXIMO_DIAS_GRACIA_CORTE}.`,
    );
  }
  if (
    cambios.maxReintentosCorte !== undefined &&
    !estaEntre(cambios.maxReintentosCorte, MAXIMO_REINTENTOS_CORTE)
  ) {
    throw new ZonaFacturacionInvalidaError(
      `Los reintentos de corte deben estar entre 1 y ${MAXIMO_REINTENTOS_CORTE}.`,
    );
  }
}

function estaEntre(valor: unknown, maximo: number): boolean {
  return (
    typeof valor === 'number' &&
    Number.isInteger(valor) &&
    valor >= 1 &&
    valor <= maximo
  );
}
