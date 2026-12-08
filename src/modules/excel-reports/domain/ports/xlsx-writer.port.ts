/** Enlace dentro de una celda: se ve `text` y al pulsar abre `url`. */
export interface XlsxHyperlink {
  text: string;
  url: string;
}

export type XlsxCellValue =
  | string
  | number
  | boolean
  | Date
  | XlsxHyperlink
  | null;

export type XlsxColumnFormat =
  | 'text'
  | 'integer'
  | 'decimal'
  | 'currency_gtq'
  | 'percentage'
  | 'date'
  | 'datetime'
  /**
   * Duración. El valor llega en MINUTOS (número) y Excel la muestra como
   * horas:minutos (`[h]:mm`, p. ej. 26:05). Sigue siendo un número que se
   * puede ordenar, promediar y restar.
   */
  | 'duration';

/**
 * Color de una celda según su significado. El escritor decide la paleta:
 * success = bien, danger = problema, warning = atención, muted = sin dato.
 */
export type XlsxTone = 'success' | 'danger' | 'warning' | 'muted';

export interface XlsxTable {
  title?: string;

  headers: string[];

  rows: XlsxCellValue[][];

  /**
   * Anchos de columnas en el mismo orden
   * que headers.
   */
  widths?: number[];

  /**
   * Formato nativo de Excel por columna.
   *
   * Debe seguir el mismo orden que headers.
   *
   * null = sin formato explícito.
   */
  columnFormats?: Array<XlsxColumnFormat | null>;

  /**
   * Fila de total al pie, en el mismo orden que headers.
   * `'sum'` suma la columna con SUBTOTAL (respeta los filtros que aplique
   * quien abre el archivo); `null` deja la celda vacía.
   * La primera columna lleva la palabra «Total».
   */
  totals?: Array<'sum' | null>;

  /**
   * Color por celda, con la misma forma que `rows` (una fila por fila, una
   * entrada por columna). `null` o ausente deja la celda sin color.
   */
  tones?: Array<Array<XlsxTone | null>>;
}

export interface XlsxSheet {
  name: string;

  title?: string;

  tables: XlsxTable[];
}

export interface XlsxDocument {
  filename: string;

  /**
   * Zona horaria en la que deben materializarse
   * las celdas Date.
   *
   * Excel no conserva timezone.
   *
   * Ejemplo:
   * America/Guatemala
   */
  timezone?: string;

  sheets: XlsxSheet[];
}

export interface GeneratedXlsx {
  filename: string;

  mimeType: string;

  buffer: Buffer;
}

export interface XlsxWriterPort {
  write(document: XlsxDocument): Promise<GeneratedXlsx>;
}

export const XLSX_WRITER_PORT = Symbol('XLSX_WRITER_PORT');
