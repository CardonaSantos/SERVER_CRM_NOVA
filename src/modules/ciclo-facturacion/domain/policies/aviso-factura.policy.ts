import { DomainError } from 'src/common/hexagonal/domain-error';
import { TipoComunicacion } from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';

const MESES = [
  'ENERO',
  'FEBRERO',
  'MARZO',
  'ABRIL',
  'MAYO',
  'JUNIO',
  'JULIO',
  'AGOSTO',
  'SEPTIEMBRE',
  'OCTUBRE',
  'NOVIEMBRE',
  'DICIEMBRE',
];

/** Guatemala es UTC-6 todo el año. */
const DESFASE_GUATEMALA_MS = 6 * 60 * 60 * 1000;

/** Los mismos textos que usaban los avisos anteriores. */
const SIN_NOMBRE = 'Nombre no disponible';
const EMPRESA_POR_DEFECTO = 'Nova Sistemas S.A.';

export type DatosAvisoFactura = {
  nombre: string;
  apellidos: string | null;
  empresa: string | null;
  fechaPagoEsperada: Date | null;
  /** `YYYYMM`, si la factura no tiene fecha de pago. */
  periodo: string;
};

/** Una comunicación por factura y tipo: repetir no la duplica. */
export function claveAvisoFactura(
  tipo: TipoComunicacion,
  facturaId: number,
): string {
  return `${tipo}:factura-${facturaId}`;
}

/** Mes y año de pago en Guatemala: `NOVIEMBRE 2026`. */
export function mesDeLaFactura(
  fechaPagoEsperada: Date | null,
  periodo: string,
): string {
  if (fechaPagoEsperada) {
    const enGuatemala = new Date(
      fechaPagoEsperada.getTime() - DESFASE_GUATEMALA_MS,
    );
    return `${MESES[enGuatemala.getUTCMonth()]} ${enGuatemala.getUTCFullYear()}`;
  }
  return `${MESES[Number(periodo.slice(4, 6)) - 1]} ${periodo.slice(0, 4)}`;
}

/**
 * Variables de las plantillas de factura, en orden: nombre del cliente,
 * empresa y mes de pago (las mismas de los avisos anteriores).
 */
export function variablesAvisoFactura(datos: DatosAvisoFactura): string[] {
  const nombre = `${datos.nombre ?? ''} ${datos.apellidos ?? ''}`.trim();
  return [
    nombre || SIN_NOMBRE,
    datos.empresa?.trim() || EMPRESA_POR_DEFECTO,
    mesDeLaFactura(datos.fechaPagoEsperada, datos.periodo),
  ];
}

/** Código de un error por cliente para el registro: nunca el mensaje. */
export function codigoDeError(error: unknown): string {
  return error instanceof DomainError ? error.codigo : 'ERROR_INTERNO';
}
