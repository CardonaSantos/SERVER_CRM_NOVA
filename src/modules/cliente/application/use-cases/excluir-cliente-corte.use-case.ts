import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, RelojPort } from 'src/common/reloj/reloj.port';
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

export type ExclusionCorteClienteResult = {
  clienteId: number;
  excluido: boolean;
  motivo: string | null;
  excluidoPorId: number | null;
  excluidoEn: Date | null;
};

export type ExcluirClienteCorteInput = {
  clienteId: number;
  usuarioId: number;
  empresaId: number;
  motivo: string;
};

/**
 * Saca al cliente del corte automático por mora (un arreglo de pago, una
 * institución, un caso en revisión). Queda anotado en su historial.
 */
@Injectable()
export class ExcluirClienteCorteUseCase {
  constructor(
    @Inject(CLIENTE_REPOSITORY)
    private readonly clientes: ClienteRepositoryPort,
    @Inject(UNIDAD_DE_TRABAJO)
    private readonly unidad: UnidadDeTrabajoPort,
    @Inject(RELOJ) private readonly reloj: RelojPort,
  ) {}

  execute(
    input: ExcluirClienteCorteInput,
  ): Promise<ExclusionCorteClienteResult> {
    return this.unidad.ejecutar(async () => {
      const cliente = await this.clientes.findById(input.clienteId);
      if (!cliente) throw new ClienteNoEncontradoError();

      const fecha = this.reloj.ahora();
      cliente.excluirDelCorte({
        actorId: input.usuarioId,
        motivo: input.motivo,
        fecha,
      });
      await this.clientes.update(cliente);
      await this.clientes.registrarCambio({
        empresaId: cliente.empresaId ?? input.empresaId,
        clienteId: input.clienteId,
        tipoCambio: TipoCambioCliente.EXCLUSION_CORTE,
        estadoAnterior: cliente.estadoCliente,
        estadoNuevo: cliente.estadoCliente,
        motivo: cliente.motivoExclusionCorte,
        descripcion: 'Excluido del corte automático por mora.',
        cambiadoPorId: input.usuarioId,
      });

      return {
        clienteId: input.clienteId,
        excluido: true,
        motivo: cliente.motivoExclusionCorte,
        excluidoPorId: input.usuarioId,
        excluidoEn: fecha,
      };
    });
  }
}
