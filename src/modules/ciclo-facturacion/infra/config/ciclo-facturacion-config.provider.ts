import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CICLO_FACTURACION_CONFIG,
  CicloFacturacionConfig,
} from '../../application/ports/ciclo-facturacion-config.port';

/** Las mismas variables de los avisos anteriores. */
export const cicloFacturacionConfigProvider: Provider = {
  provide: CICLO_FACTURACION_CONFIG,
  inject: [ConfigService],
  useFactory: (config: ConfigService): CicloFacturacionConfig => ({
    plantillaAvisoGeneracion:
      config.get<string>('GENERACION_FACTURA_PLANTILLA')?.trim() || null,
    plantillaRecordatorio:
      config.get<string>('RECORDATORIO_FACTURA_PLANTILLA')?.trim() || null,
    plantillaDiaPago:
      config.get<string>('RECORDATORIO_DIA_PAGO_1_PLANTILLA')?.trim() || null,
  }),
};
