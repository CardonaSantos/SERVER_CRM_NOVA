/**
 * Deuda vencida de un cliente, en todas sus zonas: facturas pendientes,
 * parciales o vencidas (sin anuladas) cuya fecha de pago es anterior a hoy en
 * Guatemala (§3.1, C9, C15). Sin monto mínimo.
 */
export type ResumenMora = {
  facturasVencidas: number;
  montoVencido: number;
  facturaMasAntiguaId: number | null;
};

export const SIN_DEUDA_VENCIDA: ResumenMora = {
  facturasVencidas: 0,
  montoVencido: 0,
  facturaMasAntiguaId: null,
};

export function esMoroso(resumen: ResumenMora, umbral: number): boolean {
  return resumen.facturasVencidas >= umbral;
}

/**
 * Variables de la plantilla de aviso de mora, en orden: nombre del cliente,
 * facturas vencidas, monto vencido (sin la Q: la escribe la plantilla) y días de gracia.
 */
export function variablesAvisoMora(datos: {
  nombre: string;
  facturasVencidas: number;
  montoVencido: number;
  diasGracia: number;
}): string[] {
  return [
    datos.nombre.trim() || 'cliente',
    String(datos.facturasVencidas),
    datos.montoVencido.toFixed(2),
    String(datos.diasGracia),
  ];
}

/** Clave de la comunicación del aviso de mora de un caso (§4.5). */
export function claveAvisoMora(casoMoraId: number): string {
  return `AVISO_MORA:caso-${casoMoraId}`;
}
