import { ValidacionGlobalPipe } from 'src/common/validacion/validacion-global.pipe';
import { ExcluirClienteCorteDto } from './excluir-cliente-corte.dto';
import { ListarHistorialEstadoClienteQueryDto } from './listar-historial-estado-cliente-query.dto';

const pipe = new ValidacionGlobalPipe();

describe('DTO de exclusión del corte e historial', () => {
  const excluir = (body: unknown) =>
    pipe.transform(body, { type: 'body', metatype: ExcluirClienteCorteDto });

  it('la exclusión pide un motivo de 5 a 500 caracteres, recortado', async () => {
    await expect(excluir({ motivo: '  Escuela pública  ' })).resolves.toEqual({
      motivo: 'Escuela pública',
    });
    await expect(excluir({ motivo: ' abc ' })).rejects.toBeDefined();
    await expect(excluir({ motivo: 'x'.repeat(501) })).rejects.toBeDefined();
    await expect(excluir({})).rejects.toBeDefined();
    await expect(
      excluir({ motivo: 'Escuela pública', clienteId: 3 }),
    ).rejects.toBeDefined();
  });

  it('el historial lee tipos de la URL y rechaza los que no existen', async () => {
    const consultar = (query: unknown) =>
      pipe.transform(query, {
        type: 'query',
        metatype: ListarHistorialEstadoClienteQueryDto,
      });

    await expect(
      consultar({ page: '2', tipos: 'EXCLUSION_CORTE', sortDir: 'asc' }),
    ).resolves.toMatchObject({
      page: 2,
      tipos: ['EXCLUSION_CORTE'],
      sortDir: 'asc',
    });
    await expect(consultar({ tipos: ['OTRO_TIPO'] })).rejects.toBeDefined();
    await expect(consultar({ desde: '2026-01-01' })).rejects.toBeDefined();
  });
});
