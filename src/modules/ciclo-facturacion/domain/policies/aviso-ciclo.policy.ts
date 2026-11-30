import { TipoComunicacion } from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';
import { CicloFacturacionZonaReadModel } from 'src/modules/zona-facturacion/public/zona-facturacion.types';
import { AvisoCiclo } from '../enums/aviso-ciclo.enum';
import { tocaEsteDia } from './calendario-ciclo.policy';

/**
 * true si la zona encola ese aviso en esa fecha: su día llegó (29–31 como el
 * último de los meses cortos) y sus interruptores lo permiten. El aviso de
 * día de pago respeta `enviarAvisoPago`, que antes no se leía.
 */
export function tocaAviso(
  zona: CicloFacturacionZonaReadModel,
  aviso: AvisoCiclo,
  fecha: string,
): boolean {
  if (!zona.enviarRecordatorio) return false;
  switch (aviso) {
    case AvisoCiclo.RECORDATORIO_1:
      return (
        zona.enviarRecordatorio1 && tocaEsteDia(zona.diaRecordatorio1, fecha)
      );
    case AvisoCiclo.RECORDATORIO_2:
      return (
        zona.enviarRecordatorio2 && tocaEsteDia(zona.diaRecordatorio2, fecha)
      );
    case AvisoCiclo.DIA_PAGO:
      return zona.enviarAvisoPago && tocaEsteDia(zona.diaPago, fecha);
  }
}

/** Tipo de la comunicación en la cola. */
export function tipoDeAviso(aviso: AvisoCiclo): TipoComunicacion {
  switch (aviso) {
    case AvisoCiclo.RECORDATORIO_1:
      return TipoComunicacion.RECORDATORIO_1;
    case AvisoCiclo.RECORDATORIO_2:
      return TipoComunicacion.RECORDATORIO_2;
    case AvisoCiclo.DIA_PAGO:
      return TipoComunicacion.DIA_PAGO;
  }
}
