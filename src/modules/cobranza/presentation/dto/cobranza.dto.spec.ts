import { ValidacionGlobalPipe } from 'src/common/validacion/validacion-global.pipe';
import {
  EstadoAvisoMora,
  EstadoCasoMora,
} from '../../domain/enums/caso-mora.enum';
import {
  EstadoLoteCorte,
  EstadoRenglonCorte,
  ModoLoteCorte,
  OrigenLoteCorte,
} from '../../domain/enums/lote-corte.enum';
import { CasoMoraPresenter } from '../presenters/caso-mora.presenter';
import { LoteCortePresenter } from '../presenters/lote-corte.presenter';
import { CancelarCasoMoraDto } from './cancelar-caso-mora.dto';
import { ContrasenaLoteCorteDto } from './contrasena-lote-corte.dto';
import { ListarCasosMoraQueryDto } from './listar-casos-mora-query.dto';
import { ListarLotesCorteQueryDto } from './listar-lotes-corte-query.dto';

const validar = (
  metatype: new () => object,
  valor: unknown,
  type: 'query' | 'body' = 'query',
) => new ValidacionGlobalPipe().transform(valor, { type, metatype });

describe('DTO y presenters de cobranza', () => {
  it('aprobar y reintentar exigen la contraseña', async () => {
    await expect(
      validar(ContrasenaLoteCorteDto, { contrasenaActual: 'secreta' }, 'body'),
    ).resolves.toEqual({ contrasenaActual: 'secreta' });
    await expect(validar(ContrasenaLoteCorteDto, {}, 'body')).rejects.toThrow();
    await expect(
      validar(ContrasenaLoteCorteDto, { contrasenaActual: '' }, 'body'),
    ).rejects.toThrow();
  });

  it('la query de casos acepta filtros de la URL', async () => {
    await expect(
      validar(ListarCasosMoraQueryDto, {
        estados: 'ABIERTO',
        zonaId: '3',
        clienteId: '9',
        simulados: 'true',
        desde: '2027-03-01',
        hasta: '2027-03-06',
        sortBy: 'cortarDesde',
        sortDir: 'asc',
        search: '  ana ',
      }),
    ).resolves.toMatchObject({
      estados: ['ABIERTO'],
      zonaId: 3,
      clienteId: 9,
      simulados: true,
      sortBy: 'cortarDesde',
      search: 'ana',
    });
    for (const malo of [
      { estados: 'CERRADO' },
      { zonaId: '0' },
      { simulados: 'quizá' },
      { desde: '2027-02-30' },
      { sortBy: 'nombre' },
      { empresaId: '1' },
    ]) {
      await expect(
        validar(ListarCasosMoraQueryDto, malo),
      ).rejects.toBeDefined();
    }
  });

  it('la query de lotes acepta estados, modo, zona y fechas', async () => {
    await expect(
      validar(ListarLotesCorteQueryDto, {
        estados: ['PENDIENTE_APROBACION', 'APROBADO'],
        modo: 'SIMULACION',
        zonaId: '2',
        desde: '2027-03-01',
      }),
    ).resolves.toMatchObject({
      estados: ['PENDIENTE_APROBACION', 'APROBADO'],
      modo: 'SIMULACION',
      zonaId: 2,
    });
    for (const malo of [{ modo: 'PRUEBA' }, { sortBy: 'montoVencido' }]) {
      await expect(
        validar(ListarLotesCorteQueryDto, malo),
      ).rejects.toBeDefined();
    }
  });

  it('cancelar exige un motivo de 5 a 500 caracteres', async () => {
    await expect(
      validar(CancelarCasoMoraDto, { motivo: '  Pagará el viernes ' }, 'body'),
    ).resolves.toEqual({ motivo: 'Pagará el viernes' });
    for (const malo of [{}, { motivo: 'abc' }, { motivo: 'x'.repeat(501) }]) {
      await expect(
        validar(CancelarCasoMoraDto, malo, 'body'),
      ).rejects.toBeDefined();
    }
  });

  it('presenta el caso con fechas ISO y si es simulado', () => {
    const r = CasoMoraPresenter.item({
      id: 1,
      cliente: { id: 9, nombre: 'Ana Pérez' },
      zona: { id: 3, nombre: 'Norte' },
      estado: EstadoCasoMora.ABIERTO,
      estadoAviso: EstadoAvisoMora.OMITIDO_SIMULACION,
      facturasVencidas: 2,
      montoVencido: 300,
      umbralAplicado: 2,
      diasGraciaAplicados: 5,
      avisoEnviadoEn: null,
      avisoPrimerIntentoEn: null,
      cortarDesde: '2027-03-11',
      suspendidoEn: null,
      cerradoEn: null,
      motivoCierre: null,
      creadoEn: new Date('2027-03-06T16:30:00Z'),
    });
    expect(r).toMatchObject({
      simulado: true,
      cortarDesde: '2027-03-11',
      creadoEn: '2027-03-06T16:30:00.000Z',
    });
  });

  it('presenta el lote con su conteo por estado', () => {
    const porEstado = Object.fromEntries(
      Object.values(EstadoRenglonCorte).map((e) => [e, 0]),
    ) as Record<EstadoRenglonCorte, number>;
    porEstado[EstadoRenglonCorte.SIMULADO] = 3;
    const r = LoteCortePresenter.item({
      id: 1,
      zona: { id: 3, nombre: 'Norte' },
      fechaOperativa: '2027-03-11',
      origen: OrigenLoteCorte.CRON,
      modo: ModoLoteCorte.SIMULACION,
      estado: EstadoLoteCorte.COMPLETADO,
      renglones: { total: 3, porEstado, montoVencido: 0 },
      creadoPorId: null,
      creadoPor: null,
      aprobadoPorId: null,
      aprobadoPor: null,
      aprobadoEn: null,
      ejecucionIniciadaEn: null,
      ejecucionTerminadaEn: null,
      canceladoEn: null,
      creadoEn: new Date('2027-03-11T16:40:00Z'),
    });
    expect(r.renglones.total).toBe(3);
    expect(r.renglones.porEstado.SIMULADO).toBe(3);
    expect(r.renglones.porEstado.PENDIENTE).toBe(0);
  });
});
