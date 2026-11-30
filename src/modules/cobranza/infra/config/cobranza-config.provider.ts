import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  COBRANZA_CONFIG,
  CobranzaConfig,
} from '../../application/ports/cobranza-config.port';

export const cobranzaConfigProvider: Provider = {
  provide: COBRANZA_CONFIG,
  inject: [ConfigService],
  useFactory: (config: ConfigService): CobranzaConfig => ({
    plantillaAvisoMora:
      config.get<string>('AVISO_MORA_PLANTILLA')?.trim() || null,
    plantillaSuspension:
      config.get<string>('SUSPENSION_SERVICIO_PLANTILLA')?.trim() || null,
    plantillaReactivacion:
      config.get<string>('REACTIVACION_SERVICIO_PLANTILLA')?.trim() || null,
    corteActivo:
      config.get<string>('COBRANZA_CORTE_ACTIVO')?.trim().toLowerCase() ===
      'true',
  }),
};
