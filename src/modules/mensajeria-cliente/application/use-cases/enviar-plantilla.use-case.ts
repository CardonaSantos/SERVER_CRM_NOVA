import { Inject, Injectable } from '@nestjs/common';
import { IDIOMA_AVISOS } from '../../domain/policies/comunicacion.policy';
import {
  PROVEEDOR_MENSAJES,
  ProveedorMensajesPort,
} from '../ports/proveedor-mensajes.port';

export type EnviarPlantillaInput = {
  telefono: string;
  plantilla: string;
  variables: string[];
};

/** Un aviso suelto (factura, ticket) a un teléfono ya normalizado. */
@Injectable()
export class EnviarPlantillaUseCase {
  constructor(
    @Inject(PROVEEDOR_MENSAJES)
    private readonly proveedor: ProveedorMensajesPort,
  ) {}

  execute(input: EnviarPlantillaInput): Promise<{ mensajeId: string | null }> {
    return this.proveedor.enviar({ ...input, idioma: IDIOMA_AVISOS });
  }
}
