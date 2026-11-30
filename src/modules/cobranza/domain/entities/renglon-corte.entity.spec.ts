import {
  CodigoRenglonCorte,
  EstadoRenglonCorte,
  ModoLoteCorte,
} from '../enums/lote-corte.enum';
import { CobranzaLoteInvalidoError } from '../errors/cobranza.errors';
import { CasoMoraEntity } from './caso-mora.entity';
import { RenglonCorteEntity } from './renglon-corte.entity';

const AHORA = new Date('2027-03-11T16:30:00Z');

const caso = (sinAviso = false) => {
  const c = CasoMoraEntity.hydrate({
    ...CasoMoraEntity.abrir(
      {
        clienteId: 5,
        facturacionZonaId: 3,
        facturasVencidas: 2,
        montoVencido: 300,
        facturaMasAntiguaId: 900,
        umbral: 2,
        diasGracia: 5,
        simulado: false,
        fechaOperativa: '2027-03-06',
      },
      AHORA,
    ).toPrimitives(),
    id: 12,
  });
  if (sinAviso) c.registrarAvisoNoEntregable(AHORA, '2027-03-06', AHORA);
  else c.registrarAvisoEnviado(AHORA, '2027-03-06', AHORA);
  return c;
};

const ACCESO = {
  accesoInternetId: 50,
  accesoActivo: true,
  cuentaPppoeId: 51,
  cuentaActiva: true,
  cuentaEnError: false,
  cuentaSuspendida: false,
  mikrotikRouterId: 7,
};

describe('RenglonCorteEntity', () => {
  it('con cuenta cortable queda por cortar y copia deuda, cuenta y router', () => {
    const r = RenglonCorteEntity.armar(
      {
        caso: caso(true),
        cuenta: { resultado: 'CORTABLE', acceso: ACCESO },
        modo: ModoLoteCorte.REAL,
      },
      AHORA,
    );
    expect(r.porCortar).toBe(true);
    expect(r.ocupaAlCaso).toBe(true);
    expect(r.toPrimitives()).toMatchObject({
      casoMoraId: 12,
      clienteId: 5,
      accesoInternetId: 50,
      cuentaPppoeId: 51,
      mikrotikRouterId: 7,
      facturasVencidas: 2,
      montoVencido: 300,
      sinAviso: true,
      intentos: 0,
      errorCodigo: null,
    });
  });

  it('en simulación queda simulado', () => {
    const r = RenglonCorteEntity.armar(
      {
        caso: caso(),
        cuenta: { resultado: 'CORTABLE', acceso: ACCESO },
        modo: ModoLoteCorte.SIMULACION,
      },
      AHORA,
    );
    expect(r.estado).toBe(EstadoRenglonCorte.SIMULADO);
    expect(r.porCortar).toBe(false);
    expect(r.ocupaAlCaso).toBe(true);
  });

  it('sin cuenta solo se reporta y el caso sigue abierto', () => {
    const r = RenglonCorteEntity.armar(
      {
        caso: caso(),
        cuenta: { resultado: 'SIN_CUENTA' },
        modo: ModoLoteCorte.REAL,
      },
      AHORA,
    );
    expect(r.estado).toBe(EstadoRenglonCorte.SIN_CUENTA_PPPOE);
    expect(r.ocupaAlCaso).toBe(false);
    expect(r.toPrimitives().errorCodigo).toBe(
      CodigoRenglonCorte.SIN_CUENTA_PPPOE,
    );
  });

  it('cuenta ambigua o no activa no aplica', () => {
    const r = RenglonCorteEntity.armar(
      {
        caso: caso(),
        cuenta: {
          resultado: 'NO_APLICA',
          codigo: CodigoRenglonCorte.CUENTA_AMBIGUA,
          acceso: null,
        },
        modo: ModoLoteCorte.SIMULACION,
      },
      AHORA,
    );
    expect(r.estado).toBe(EstadoRenglonCorte.OMITIDO_NO_APLICA);
    expect(r.ocupaAlCaso).toBe(false);
    expect(r.toPrimitives()).toMatchObject({
      errorCodigo: CodigoRenglonCorte.CUENTA_AMBIGUA,
      errorMensaje: 'El cliente tiene más de un acceso PPPoE activo.',
      cuentaPppoeId: null,
    });
  });

  it('exige un caso guardado', () => {
    const nuevo = CasoMoraEntity.abrir(
      {
        clienteId: 5,
        facturacionZonaId: 3,
        facturasVencidas: 2,
        montoVencido: 300,
        facturaMasAntiguaId: null,
        umbral: 2,
        diasGracia: 0,
        simulado: true,
        fechaOperativa: '2027-03-06',
      },
      AHORA,
    );
    expect(() =>
      RenglonCorteEntity.armar(
        {
          caso: nuevo,
          cuenta: { resultado: 'SIN_CUENTA' },
          modo: ModoLoteCorte.REAL,
        },
        AHORA,
      ),
    ).toThrow(CobranzaLoteInvalidoError);
  });
});
