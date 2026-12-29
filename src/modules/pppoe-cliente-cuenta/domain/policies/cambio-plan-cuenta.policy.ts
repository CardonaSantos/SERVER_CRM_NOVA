import { EstadoCuentaPppoe } from '../enums/estado-cuenta-pppoe.enum';

/** El plan se cambia cuando el router ya tiene el usuario y la cuenta no quedó a medias. */
export function estadoAdmiteCambioDePlan(estado: string): boolean {
  return (
    [
      EstadoCuentaPppoe.EN_INSTALACION,
      EstadoCuentaPppoe.ACTIVA,
      EstadoCuentaPppoe.SUSPENDIDA,
    ] as string[]
  ).includes(estado);
}
