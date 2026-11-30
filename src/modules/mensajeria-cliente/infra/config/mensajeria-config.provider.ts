import { Logger, Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  MENSAJERIA_CONFIG,
  MensajeriaConfig,
} from '../../application/ports/mensajeria-config.port';

/** Solo el texto exacto `true` lo enciende: cualquier otro valor lo apaga. */
export const mensajeriaConfigProvider: Provider = {
  provide: MENSAJERIA_CONFIG,
  inject: [ConfigService],
  useFactory: (config: ConfigService): MensajeriaConfig => {
    const envioAutomaticoActivo =
      config
        .get<string>('MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO')
        ?.trim()
        .toLowerCase() === 'true';
    if (!envioAutomaticoActivo) {
      new Logger('MensajeriaCliente').warn(
        'MENSAJERIA_ENVIO_AUTOMATICO_ACTIVO no está en true: las comunicaciones automáticas se registran pero no se envían.',
      );
    }
    return { envioAutomaticoActivo };
  },
};
