import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  ZONA_FACTURACION_CONFIG,
  ZonaFacturacionConfig,
} from '../../application/ports/zona-facturacion-config.port';

const PLANTILLAS_CORTE = [
  'AVISO_MORA_PLANTILLA',
  'SUSPENSION_SERVICIO_PLANTILLA',
] as const;

export const zonaFacturacionConfigProvider: Provider = {
  provide: ZONA_FACTURACION_CONFIG,
  inject: [ConfigService],
  useFactory: (config: ConfigService): ZonaFacturacionConfig => ({
    plantillasCorteConfiguradas: PLANTILLAS_CORTE.every(
      (nombre) => !!config.get<string>(nombre)?.trim(),
    ),
  }),
};
