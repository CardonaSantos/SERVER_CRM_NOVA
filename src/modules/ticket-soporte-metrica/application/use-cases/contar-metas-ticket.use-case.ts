import { Injectable } from '@nestjs/common';
import { EstadoMetaTicket } from '../../domain/enums/estado-meta-ticket.enum';
import { MetaTicketFiltros } from '../../domain/read-models/meta-ticket.read-model';
import { AvanceMetasService } from '../services/avance-metas.service';

export type ContarMetasTicketInput = Pick<
  MetaTicketFiltros,
  'tecnicoId' | 'desde' | 'hasta' | 'search'
>;

export type ContadoresMetaTicket = {
  porEstado: Record<EstadoMetaTicket, number>;
  todas: number;
};

@Injectable()
export class ContarMetasTicketUseCase {
  constructor(private readonly avance: AvanceMetasService) {}

  /** Cuántas metas hay en cada estado, con los filtros de la lista. */
  async execute(input: ContarMetasTicketInput): Promise<ContadoresMetaTicket> {
    const metas = await this.avance.buscar(input);
    const porEstado = Object.fromEntries(
      Object.values(EstadoMetaTicket).map((estado) => [
        estado,
        metas.filter((m) => m.estado === estado).length,
      ]),
    ) as Record<EstadoMetaTicket, number>;

    return { porEstado, todas: metas.length };
  }
}
