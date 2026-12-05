import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  TARIFAS_WHATSAPP,
  TarifasWhatsapp,
} from '../../application/ports/tarifas-whatsapp.port';

/** Un precio vacío, no numérico o que no sea mayor que cero es "sin tarifa". */
export function leerTarifa(valor: string | undefined): number | null {
  const tarifa = Number(valor?.trim() || NaN);
  return Number.isFinite(tarifa) && tarifa > 0 ? tarifa : null;
}

export const tarifasWhatsappProvider: Provider = {
  provide: TARIFAS_WHATSAPP,
  inject: [ConfigService],
  useFactory: (config: ConfigService): TarifasWhatsapp => ({
    marketing: leerTarifa(config.get<string>('WHATSAPP_TARIFA_MARKETING_USD')),
    servicio: leerTarifa(config.get<string>('WHATSAPP_TARIFA_SERVICIO_USD')),
  }),
};
