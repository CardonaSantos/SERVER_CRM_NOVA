import { Inject, Injectable } from '@nestjs/common';
import {
  UNIDAD_DE_TRABAJO,
  UnidadDeTrabajoPort,
} from 'src/common/transaccion/unidad-de-trabajo.port';
import { TipoCambioCliente } from '../../domain/enums/tipo-cambio-cliente.enum';
import { ClienteNoEncontradoError } from '../../domain/errors/cliente.errors';
import {
  CLIENTE_REPOSITORY,
  ClienteRepositoryPort,
} from '../../domain/ports/cliente-repository.port';
import { ExclusionCorteClienteResult } from './excluir-cliente-corte.use-case';

export type QuitarExclusionCorteClienteInput = {
  clienteId: number;
  usuarioId: number;
  empresaId: number;
};

/**
 * Devuelve al cliente a la cobranza normal: si sigue en mora, empieza de cero
 * (aviso y gracia completa). Queda anotado en su historial.
 */
@Injectable()
export class QuitarExclusionCorteClienteUseCase {
  constructor(
    @Inject(CLIENTE_REPOSITORY)
    private readonly clientes: ClienteRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
  ) {}

  execute(
    input: QuitarExclusionCorteClienteInput,
  ): Promise<ExclusionCorteClienteResult> {
    return this.unidad.ejecutar(async () => {
      const cliente = await this.clientes.findById(input.clienteId);
      if (!cliente) throw new ClienteNoEncontradoError();

      const motivoAnterior = cliente.motivoExclusionCorte;
      cliente.quitarExclusionCorte();
      await this.clientes.update(cliente);
      await this.clientes.registrarCambio({
        empresaId: cliente.empresaId ?? input.empresaId,
        clienteId: input.clienteId,
        tipoCambio: TipoCambioCliente.FIN_EXCLUSION_CORTE,
        estadoAnterior: cliente.estadoCliente,
        estadoNuevo: cliente.estadoCliente,
        motivo: null,
        descripcion: motivoAnterior
          ? `Vuelve al corte automático. Motivo de la exclusión: ${motivoAnterior}`
          : 'Vuelve al corte automático.',
        cambiadoPorId: input.usuarioId,
      });

      return {
        clienteId: input.clienteId,
        excluido: false,
        motivo: null,
        excluidoPorId: null,
        excluidoEn: null,
      };
    });
  }
}
