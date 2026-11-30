import {
  EstadoLoteCorte,
  EstadoRenglonCorte,
  ModoLoteCorte,
  OrigenLoteCorte,
} from '../enums/lote-corte.enum';
import { CobranzaLoteInvalidoError } from '../errors/cobranza.errors';
import { RenglonCorteProps } from '../props/lote-corte.props';
import { LoteCorteEntity } from './lote-corte.entity';
import { RenglonCorteEntity } from './renglon-corte.entity';

const AHORA = new Date('2027-03-11T16:30:00Z');

const renglon = (estado: EstadoRenglonCorte) =>
  RenglonCorteEntity.hydrate({
    id: null,
    loteCorteId: null,
    casoMoraId: 1,
    clienteId: 1,
    accesoInternetId: null,
    cuentaPppoeId: null,
    mikrotikRouterId: null,
    estado,
    facturasVencidas: 2,
    montoVencido: 300,
    sinAviso: false,
    intentos: 0,
    pppoeOperacionId: null,
    errorCodigo: null,
    errorMensaje: null,
    excluidoPorId: null,
    excluidoEn: null,
    motivoExclusion: null,
    creadoEn: AHORA,
    actualizadoEn: AHORA,
  } satisfies RenglonCorteProps);

const BASE = {
  facturacionZonaId: 3,
  fechaOperativa: '2027-03-11',
  origen: OrigenLoteCorte.CRON,
  modo: ModoLoteCorte.REAL,
  automatico: false,
  creadoPorId: null,
};

describe('LoteCorteEntity', () => {
  it('la simulación nace completada', () => {
    const lote = LoteCorteEntity.armar(
      { ...BASE, modo: ModoLoteCorte.SIMULACION },
      [renglon(EstadoRenglonCorte.SIMULADO)],
      AHORA,
    );
    expect(lote.estado).toBe(EstadoLoteCorte.COMPLETADO);
  });

  it('en real con algo por cortar espera aprobación', () => {
    const lote = LoteCorteEntity.armar(
      BASE,
      [
        renglon(EstadoRenglonCorte.PENDIENTE),
        renglon(EstadoRenglonCorte.SIN_CUENTA_PPPOE),
      ],
      AHORA,
    );
    expect(lote.toPrimitives()).toMatchObject({
      estado: EstadoLoteCorte.PENDIENTE_APROBACION,
      aprobadoEn: null,
      fechaOperativa: '2027-03-11',
    });
  });

  it('en automático nace aprobado', () => {
    const lote = LoteCorteEntity.armar(
      { ...BASE, automatico: true },
      [renglon(EstadoRenglonCorte.PENDIENTE)],
      AHORA,
    );
    expect(lote.toPrimitives()).toMatchObject({
      estado: EstadoLoteCorte.APROBADO,
      aprobadoEn: AHORA,
      aprobadoPorId: null,
    });
  });

  it('en real sin nada por cortar nace completado (solo reporta)', () => {
    const lote = LoteCorteEntity.armar(
      { ...BASE, automatico: true },
      [renglon(EstadoRenglonCorte.OMITIDO_NO_APLICA)],
      AHORA,
    );
    expect(lote.estado).toBe(EstadoLoteCorte.COMPLETADO);
  });

  it.each([
    [
      { ...BASE, fechaOperativa: '11/03/2027' },
      [renglon(EstadoRenglonCorte.PENDIENTE)],
    ],
    [
      { ...BASE, facturacionZonaId: 0 },
      [renglon(EstadoRenglonCorte.PENDIENTE)],
    ],
    [BASE, []],
    [
      { ...BASE, origen: OrigenLoteCorte.MANUAL },
      [renglon(EstadoRenglonCorte.PENDIENTE)],
    ],
  ])('rechaza un lote inválido', (input, renglones) => {
    expect(() => LoteCorteEntity.armar(input, renglones, AHORA)).toThrow(
      CobranzaLoteInvalidoError,
    );
  });
});
