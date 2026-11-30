import { Inject, Injectable } from '@nestjs/common';
import {
  normalizarPaginacion,
  ResultadoPaginado,
} from 'src/common/hexagonal/paginacion';
import { ComunicacionClienteNoEncontradoError } from '../../domain/errors/mensajeria-cliente.errors';
import {
  COMUNICACION_QUERY,
  ComunicacionQueryPort,
} from '../../domain/ports/comunicacion-query.port';
import {
  DESTINATARIO_QUERY,
  DestinatarioQueryPort,
} from '../../domain/ports/destinatario-query.port';
import {
  ComunicacionClienteFiltros,
  ComunicacionClienteItem,
} from '../../domain/read-models/comunicacion.read-model';

export type ListarComunicacionesClienteInput = ComunicacionClienteFiltros & {
  clienteId: number;
  page?: number;
  limit?: number;
};

/**
 * Qué se le comunicó al cliente de forma automática y en qué quedó cada
 * mensaje (enviado, omitido y por qué, reintentos). Incluye eliminados.
 */
@Injectable()
export class ListarComunicacionesClienteUseCase {
  constructor(
    @Inject(DESTINATARIO_QUERY)
    private readonly clientes: DestinatarioQueryPort,
    @Inject(COMUNICACION_QUERY)
    private readonly comunicaciones: ComunicacionQueryPort,
  ) {}

  async execute(
    input: ListarComunicacionesClienteInput,
  ): Promise<ResultadoPaginado<ComunicacionClienteItem>> {
    const [cliente] = await this.clientes.findByIds([input.clienteId]);
    if (!cliente) throw new ComunicacionClienteNoEncontradoError();

    const { clienteId, page, limit, ...filtros } = input;
    return this.comunicaciones.findDeCliente(
      clienteId,
      filtros,
      normalizarPaginacion({ page, limit }),
    );
  }
}
