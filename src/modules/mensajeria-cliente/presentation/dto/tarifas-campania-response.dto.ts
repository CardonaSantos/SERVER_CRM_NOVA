export class TarifasCampaniaResponseDto {
  /** Moneda de las tarifas */ moneda: string;
  /** Precio aproximado por mensaje de marketing; null sin configurar */
  marketing: number | null;
  /** Precio aproximado por mensaje de servicio; null sin configurar */
  servicio: number | null;
}
