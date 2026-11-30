import {
  EstadoAvisoMora,
  EstadoCasoMora,
  MotivoCierreCasoMora,
} from '../enums/caso-mora.enum';
import {
  CobranzaCasoEstadoInvalidoError,
  CobranzaCasoInvalidoError,
} from '../errors/cobranza.errors';
import { AbrirCasoMoraProps } from '../props/caso-mora.props';
import { CasoMoraEntity } from './caso-mora.entity';

const AHORA = new Date('2027-03-06T16:30:00Z');
const ENVIO = new Date('2027-03-06T17:00:00Z');

const ABRIR: AbrirCasoMoraProps = {
  clienteId: 5,
  facturacionZonaId: 3,
  facturasVencidas: 2,
  montoVencido: 300.004,
  facturaMasAntiguaId: 900,
  umbral: 2,
  diasGracia: 5,
  simulado: false,
  fechaOperativa: '2027-03-06',
};

const conId = (caso: CasoMoraEntity) =>
  CasoMoraEntity.hydrate({ ...caso.toPrimitives(), id: 1 });

describe('CasoMoraEntity', () => {
  it('abre en real con aviso pendiente y sin fecha de corte', () => {
    const p = CasoMoraEntity.abrir(ABRIR, AHORA).toPrimitives();
    expect(p).toMatchObject({
      estado: EstadoCasoMora.ABIERTO,
      estadoAviso: EstadoAvisoMora.PENDIENTE,
      cortarDesde: null,
      umbralAplicado: 2,
      diasGraciaAplicados: 5,
      montoVencido: 300,
      creadoEn: AHORA,
    });
  });

  it('en simulación no avisa y la gracia corre desde la detección', () => {
    const caso = CasoMoraEntity.abrir({ ...ABRIR, simulado: true }, AHORA);
    expect(caso.simulado).toBe(true);
    expect(caso.cortarDesde).toBe('2027-03-11');
    expect(caso.listoParaLote('2027-03-10')).toBe(false);
    expect(caso.listoParaLote('2027-03-11')).toBe(true);
  });

  it.each([
    [{ facturasVencidas: 1 }],
    [{ umbral: 0, facturasVencidas: 0 }],
    [{ diasGracia: -1 }],
    [{ diasGracia: 31 }],
    [{ montoVencido: -5 }],
    [{ clienteId: 0 }],
  ])('rechaza abrir con datos inválidos %j', (cambio) => {
    expect(() => CasoMoraEntity.abrir({ ...ABRIR, ...cambio }, AHORA)).toThrow(
      CobranzaCasoInvalidoError,
    );
  });

  it('con el aviso enviado, corta desde el envío más la gracia', () => {
    const caso = conId(CasoMoraEntity.abrir(ABRIR, AHORA));
    expect(caso.listoParaLote('2027-04-01')).toBe(false);

    caso.registrarAvisoEnviado(ENVIO, '2027-03-06', ENVIO);
    expect(caso.toPrimitives()).toMatchObject({
      estadoAviso: EstadoAvisoMora.ENVIADO,
      avisoEnviadoEn: ENVIO,
      cortarDesde: '2027-03-11',
    });
    expect(caso.sinAviso).toBe(false);
    expect(caso.listoParaLote('2027-03-11')).toBe(true);
    expect(() =>
      caso.registrarAvisoEnviado(ENVIO, '2027-03-06', ENVIO),
    ).toThrow(CobranzaCasoEstadoInvalidoError);
  });

  it('sin entrega, corta desde el primer intento (C5)', () => {
    const caso = conId(CasoMoraEntity.abrir(ABRIR, AHORA));
    caso.registrarAvisoNoEntregable(AHORA, '2027-03-06', ENVIO);
    expect(caso.sinAviso).toBe(true);
    expect(caso.cortarDesde).toBe('2027-03-11');
  });

  it('un caso simulado no recibe resultado de aviso', () => {
    const caso = conId(
      CasoMoraEntity.abrir({ ...ABRIR, simulado: true }, AHORA),
    );
    expect(() =>
      caso.registrarAvisoEnviado(ENVIO, '2027-03-06', ENVIO),
    ).toThrow(CobranzaCasoEstadoInvalidoError);
  });

  it('pasa a la cola solo listo para lote', () => {
    const caso = conId(CasoMoraEntity.abrir(ABRIR, AHORA));
    caso.registrarAvisoEnviado(ENVIO, '2027-03-06', ENVIO);
    expect(() => caso.pasarACola('2027-03-10', AHORA)).toThrow(
      CobranzaCasoEstadoInvalidoError,
    );
    caso.pasarACola('2027-03-11', AHORA);
    expect(caso.estado).toBe(EstadoCasoMora.EN_COLA);
    expect(caso.listoParaLote('2027-03-12')).toBe(false);
  });

  it('se cierra por pago (resuelto) o se cancela', () => {
    const pagado = conId(CasoMoraEntity.abrir(ABRIR, AHORA));
    pagado.cerrar({
      motivo: MotivoCierreCasoMora.PAGO,
      fecha: ENVIO,
      usuarioId: null,
      comentario: null,
    });
    expect(pagado.toPrimitives()).toMatchObject({
      estado: EstadoCasoMora.RESUELTO,
      motivoCierre: MotivoCierreCasoMora.PAGO,
      cerradoEn: ENVIO,
    });

    const excluido = conId(CasoMoraEntity.abrir(ABRIR, AHORA));
    excluido.cerrar({
      motivo: MotivoCierreCasoMora.EXCLUIDO_MANUAL,
      fecha: ENVIO,
      usuarioId: null,
      comentario: null,
    });
    expect(excluido.estado).toBe(EstadoCasoMora.CANCELADO);
    expect(() =>
      excluido.cerrar({
        motivo: MotivoCierreCasoMora.PAGO,
        fecha: ENVIO,
        usuarioId: null,
        comentario: null,
      }),
    ).toThrow(CobranzaCasoEstadoInvalidoError);
  });

  it('la cancelación manual exige motivo de 5 a 500 caracteres', () => {
    const caso = conId(CasoMoraEntity.abrir(ABRIR, AHORA));
    const cancelar = (comentario: string | null) =>
      caso.cerrar({
        motivo: MotivoCierreCasoMora.CANCELADO_MANUAL,
        fecha: ENVIO,
        usuarioId: 4,
        comentario,
      });
    expect(() => cancelar(null)).toThrow(CobranzaCasoInvalidoError);
    expect(() => cancelar('  abc  ')).toThrow(CobranzaCasoInvalidoError);
    expect(() => cancelar('x'.repeat(501))).toThrow(CobranzaCasoInvalidoError);

    cancelar('  Pagará el viernes  ');
    expect(caso.toPrimitives()).toMatchObject({
      estado: EstadoCasoMora.CANCELADO,
      cerradoPorId: 4,
      comentarioCierre: 'Pagará el viernes',
    });
  });

  it('solo un caso suspendido se cierra en la revisión de suspendidos', () => {
    const caso = CasoMoraEntity.hydrate({
      ...CasoMoraEntity.abrir(ABRIR, AHORA).toPrimitives(),
      id: 1,
      estado: EstadoCasoMora.SUSPENDIDO,
    });

    caso.cerrarSuspendido(MotivoCierreCasoMora.REACTIVADO, AHORA);

    expect(caso.estado).toBe(EstadoCasoMora.RESUELTO);
    expect(caso.toPrimitives()).toMatchObject({
      motivoCierre: MotivoCierreCasoMora.REACTIVADO,
      cerradoEn: AHORA,
    });
    expect(() =>
      caso.cerrarSuspendido(MotivoCierreCasoMora.REACTIVADO, AHORA),
    ).toThrow(CobranzaCasoEstadoInvalidoError);
  });

  it('en cola solo se cierra si es simulado', () => {
    const real = conId(CasoMoraEntity.abrir(ABRIR, AHORA));
    real.registrarAvisoEnviado(ENVIO, '2027-03-06', ENVIO);
    real.pasarACola('2027-03-11', AHORA);
    expect(real.admiteCierre).toBe(false);
    expect(() =>
      real.cerrar({
        motivo: MotivoCierreCasoMora.CANCELADO_MANUAL,
        fecha: ENVIO,
        usuarioId: 4,
        comentario: 'Pagará el viernes',
      }),
    ).toThrow('El caso ya está en un lote de corte: exclúyalo del lote.');

    const simulado = conId(
      CasoMoraEntity.abrir({ ...ABRIR, simulado: true }, AHORA),
    );
    simulado.pasarACola('2027-03-11', AHORA);
    expect(simulado.admiteCierre).toBe(true);
  });

  it('las fechas se devuelven copiadas', () => {
    const caso = CasoMoraEntity.abrir(ABRIR, AHORA);
    caso.toPrimitives().creadoEn.setFullYear(2000);
    expect(caso.toPrimitives().creadoEn).toEqual(AHORA);
  });

  it('hydrate rechaza un id inválido', () => {
    const p = CasoMoraEntity.abrir(ABRIR, AHORA).toPrimitives();
    expect(() => CasoMoraEntity.hydrate({ ...p, id: -1 })).toThrow(
      CobranzaCasoInvalidoError,
    );
  });
});
