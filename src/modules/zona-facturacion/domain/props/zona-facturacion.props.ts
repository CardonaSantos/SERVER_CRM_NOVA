import { ModoCorteZona } from '../enums/modo-corte-zona.enum';

/** Lo que se configura de una zona. */
export type ZonaFacturacionConfiguracion = {
  nombre: string;
  diaGeneracionFactura: number;
  diaPago: number;
  /** `null` solo en registros anteriores; al configurar se exige un día. */
  diaRecordatorio: number | null;
  diaSegundoRecordatorio: number | null;
  /** Interruptor general de avisos de la zona. */
  enviarRecordatorio: boolean;
  enviarRecordatorioGeneracion: boolean;
  enviarAvisoPago: boolean;
  enviarRecordatorio1: boolean;
  enviarRecordatorio2: boolean;
};

/**
 * Cobranza de la zona. Solo la cambia la administración, con su propia
 * operación. `diaCorte` (día del mes, capturado antes) ya no se usa.
 */
export type ConfiguracionCorteZona = {
  modoCorte: ModoCorteZona;
  /** Facturas vencidas para entrar en mora (columna `suspenderTrasFacturas`). */
  facturasVencidasCorte: number | null;
  /** Días entre el aviso de mora y el corte. */
  diasGraciaCorte: number | null;
  /** Intentos de corte por cliente antes de dejarlo para revisión. */
  maxReintentosCorte: number;
  corteConfiguradoPorId: number | null;
  corteConfiguradoEn: Date | null;
  /** Desde cuándo está en el modo actual (C18: un mes en SOLO_LISTA). */
  modoCorteDesde: Date | null;
};

export type ZonaFacturacionProps = ZonaFacturacionConfiguracion &
  ConfiguracionCorteZona & {
    id: number | null;
    empresaId: number;
    creadoEn: Date;
    actualizadoEn: Date;
    eliminadoEn: Date | null;
    eliminadoPorId: number | null;
  };

export type CrearZonaFacturacionProps = {
  empresaId: number;
  nombre: string;
  diaGeneracionFactura: number;
  diaPago: number;
  diaRecordatorio: number;
  diaSegundoRecordatorio: number;
  enviarRecordatorio: boolean;
  enviarRecordatorioGeneracion: boolean;
  enviarAvisoPago: boolean;
  enviarRecordatorio1: boolean;
  enviarRecordatorio2: boolean;
};

/** Lo que no llega no cambia. */
export type ConfigurarZonaFacturacionProps = Partial<
  Omit<CrearZonaFacturacionProps, 'empresaId'>
>;

/** Lo que no llega no cambia; `null` quita facturas vencidas o gracia. */
export type CambiosCorteZona = Partial<
  Pick<
    ConfiguracionCorteZona,
    | 'modoCorte'
    | 'facturasVencidasCorte'
    | 'diasGraciaCorte'
    | 'maxReintentosCorte'
  >
>;
