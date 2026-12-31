import {
  EstadoComunicacion,
  MotivoComunicacion,
  TipoComunicacion,
} from '../../domain/enums/comunicacion.enum';

export class DeudaInformadaResponseDto {
  /** Facturas vencidas que decía el mensaje */
  facturas: number;
  /** Total vencido que decía el mensaje */
  total: number;
  /** Días de gracia del aviso de mora */
  diasGracia: number | null;
}

export class ComunicacionClienteResponseDto {
  /** Id de la comunicación */
  id: number;
  /** Qué se le comunicó */
  tipo: TipoComunicacion;
  /** En qué quedó */
  estado: EstadoComunicacion;
  /** Por qué no se envió (omitida, no entregable, fallida) */
  motivo: MotivoComunicacion | null;
  /** Plantilla de WhatsApp usada */
  plantilla: string | null;
  /** Números a los que se intentó enviar */
  destinos: string[];
  /** Intentos de envío */
  intentos: number;
  /** Código del último error de WhatsApp */
  errorCodigo: string | null;
  /** Cuándo sale (o el siguiente reintento), ISO 8601 */
  programadaPara: string;
  /** Primera vez que se intentó, ISO 8601 */
  primerIntentoEn: string | null;
  /** Cuándo la aceptó WhatsApp, ISO 8601 */
  enviadaEn: string | null;
  /** Factura a la que se refiere, si aplica */
  facturaInternetId: number | null;
  /** La deuda informada (avisos de mora y de suspensión) */
  deuda: DeudaInformadaResponseDto | null;
  /** Cuándo se registró, ISO 8601 */
  creadoEn: string;
}
