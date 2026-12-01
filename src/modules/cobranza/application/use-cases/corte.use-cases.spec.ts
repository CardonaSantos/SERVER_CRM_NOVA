import { RelojFijo } from 'src/common/reloj/reloj-fijo';
import { UnidadDeTrabajoEnMemoria } from 'src/common/transaccion/unidad-de-trabajo-en-memoria';
import { TipoComunicacion } from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';
import { ZonaFacturacionFacadePort } from 'src/modules/zona-facturacion/public/zona-facturacion.facade.port';
import {
  ConfiguracionCorteZonaReadModel,
  ModoCorteZona,
} from 'src/modules/zona-facturacion/public/zona-facturacion.types';
import { CasoMoraEntity } from '../../domain/entities/caso-mora.entity';
import {
  EstadoCasoMora,
  MotivoCierreCasoMora,
} from '../../domain/enums/caso-mora.enum';
import {
  CodigoRenglonCorte,
  EstadoLoteCorte,
  EstadoRenglonCorte,
  TipoEventoLoteCorte,
} from '../../domain/enums/lote-corte.enum';
import {
  CobranzaLoteEstadoInvalidoError,
  CobranzaModoNoPermitidoError,
  CobranzaRenglonEstadoInvalidoError,
  CobranzaRenglonNoEncontradoError,
} from '../../domain/errors/cobranza.errors';
import { CobranzaQueryPort } from '../../domain/ports/cobranza-query.port';
import { LoteCorteDetalle } from '../../domain/read-models/lote-corte.read-model';
import { CarteraMoraFake } from '../../test/fakes/cartera-mora.fake';
import { CasosMoraFake } from '../../test/fakes/casos-mora.fake';
import { CobranzaEventosFake } from '../../test/fakes/cobranza-eventos.fake';
import { LotesCorteFake } from '../../test/fakes/lotes-corte.fake';
import { MensajeriaClienteFake } from '../../test/fakes/mensajeria-cliente.fake';
import { PppoeProvisionamientoFake } from '../../test/fakes/pppoe-provisionamiento.fake';
import { ActualizarAvisosMoraService } from '../services/actualizar-avisos-mora.service';
import { CancelarLoteService } from '../services/cancelar-lote.service';
import { CortarRenglonService } from '../services/cortar-renglon.service';
import { AprobarLoteCorteUseCase } from './aprobar-lote-corte.use-case';
import { ArmarLoteCorteUseCase } from './armar-lote-corte.use-case';
import { CancelarLoteCorteUseCase } from './cancelar-lote-corte.use-case';
import { EjecutarLoteCorteUseCase } from './ejecutar-lote-corte.use-case';
import { ExcluirRenglonCorteUseCase } from './excluir-renglon-corte.use-case';
import {
  LiberarLotesCorteUseCase,
  MOTIVO_VENCIDO,
  MOTIVO_ZONA_NO_CORTA,
} from './liberar-lotes-corte.use-case';
import { ListarLotesPorEjecutarUseCase } from './listar-lotes-por-ejecutar.use-case';
import { ReintentarRenglonCorteUseCase } from './reintentar-renglon-corte.use-case';
import { ReautenticacionOperadorPort } from '../ports/reautenticacion-operador.port';

/** 10:30 de Guatemala del 6 de marzo. */
const JORNADA = '2027-03-06T16:30:00Z';
const HOY = '2027-03-06';
const MANANA = '2027-03-07';
const USUARIO = 9;

const zona = (
  modoCorte = ModoCorteZona.CON_APROBACION,
): ConfiguracionCorteZonaReadModel => ({
  zonaId: 1,
  modoCorte,
  facturasVencidasCorte: 2,
  diasGraciaCorte: 5,
  maxReintentosCorte: 2,
});

describe('corte por mora', () => {
  let casos: CasosMoraFake;
  let lotes: LotesCorteFake;
  let cartera: CarteraMoraFake;
  let mensajeria: MensajeriaClienteFake;
  let eventos: CobranzaEventosFake;
  let pppoe: PppoeProvisionamientoFake;
  let reloj: RelojFijo;
  let corteActivo: boolean;
  let modoActual: ModoCorteZona;
  let confirmaciones: [number, string][];
  let avisosOficina: {
    loteId: number;
    suspendidos: number;
    conProblema: number;
  }[];

  const config = () => ({
    plantillaAvisoMora: 'aviso_mora',
    plantillaSuspension: 'suspension',
    plantillaReactivacion: 'reactivacion',
    corteActivo,
  });
  const unidad = new UnidadDeTrabajoEnMemoria();
  const reautenticacion: ReautenticacionOperadorPort = {
    confirmar: (usuarioId, contrasena) => {
      confirmaciones.push([usuarioId, contrasena]);
      return contrasena === 'correcta'
        ? Promise.resolve()
        : Promise.reject(new Error('credenciales'));
    },
  };
  const consultas = {
    findLote: async (id: number) => ({ id }) as LoteCorteDetalle,
  } as unknown as CobranzaQueryPort;
  const zonas = {
    verificarAsignable: async () => undefined,
    listarConfiguracionesCorte: async () => [zona(modoActual)],
    listarCiclosFacturacion: async () => [],
  } as ZonaFacturacionFacadePort;

  const cortar = () =>
    new CortarRenglonService(
      casos,
      lotes,
      cartera,
      pppoe,
      mensajeria,
      unidad,
      config(),
      eventos,
      reloj,
    );
  const cancelacion = () =>
    new CancelarLoteService(casos, lotes, unidad, eventos, reloj);
  const ejecutar = (continuar = () => true, loteId = 1) =>
    new EjecutarLoteCorteUseCase(
      lotes,
      config(),
      eventos,
      {
        reactivadoSinFactura: async () => {},
        loteEjecutado: async (d) => {
          avisosOficina.push(d);
        },
      },
      reloj,
      cortar(),
    ).execute({ loteId, zona: zona(), continuar });
  const liberar = (
    z: ConfiguracionCorteZonaReadModel | null,
    fechaOperativa = HOY,
  ) =>
    new LiberarLotesCorteUseCase(
      casos,
      lotes,
      reloj,
      cancelacion(),
      cortar(),
    ).execute({ zonaId: 1, zona: z, fechaOperativa });
  const aprobar = (contrasenaActual = 'correcta') =>
    new AprobarLoteCorteUseCase(
      lotes,
      reautenticacion,
      zonas,
      unidad,
      consultas,
      eventos,
      reloj,
    ).execute({ loteId: 1, usuarioId: USUARIO, contrasenaActual });
  const cancelarLote = (motivo = 'Lista equivocada') =>
    new CancelarLoteCorteUseCase(lotes, consultas, cancelacion()).execute({
      loteId: 1,
      usuarioId: USUARIO,
      motivo,
    });
  const excluir = (renglonId: number) =>
    new ExcluirRenglonCorteUseCase(
      lotes,
      unidad,
      consultas,
      eventos,
      reloj,
      cancelacion(),
    ).execute({
      loteId: 1,
      renglonId,
      usuarioId: USUARIO,
      motivo: 'Prometió pagar',
    });
  const reintentar = (renglonId: number, contrasenaActual = 'correcta') =>
    new ReintentarRenglonCorteUseCase(
      lotes,
      reautenticacion,
      unidad,
      consultas,
      eventos,
      reloj,
    ).execute({ loteId: 1, renglonId, usuarioId: USUARIO, contrasenaActual });

  /** Casos con aviso enviado y gracia terminada, y su lote del día. */
  async function loteCon(
    clientes: { id: number; router?: number }[],
  ): Promise<void> {
    for (const { id, router = 7 } of clientes) {
      cartera.sembrar(id, 2);
      cartera.conCuenta(id, { mikrotikRouterId: router });
      const caso = await casos.crear(
        CasoMoraEntity.abrir(
          {
            clienteId: id,
            facturacionZonaId: 1,
            facturasVencidas: 2,
            montoVencido: 300,
            facturaMasAntiguaId: id,
            umbral: 2,
            diasGracia: 5,
            simulado: false,
            fechaOperativa: '2027-03-01',
          },
          new Date('2027-03-01T16:00:00Z'),
        ),
      );
      const enviado = new Date('2027-03-01T17:00:00Z');
      caso.registrarAvisoEnviado(enviado, '2027-03-01', enviado);
      await casos.guardar(caso, EstadoCasoMora.ABIERTO);
    }
    await new ArmarLoteCorteUseCase(
      casos,
      lotes,
      cartera,
      unidad,
      eventos,
      reloj,
      new ActualizarAvisosMoraService(casos, mensajeria, reloj),
    ).execute({ zona: zona(), fechaOperativa: HOY });
  }

  const estados = () => lotes.delLote(1).map((r) => r.estado);
  const estadoLote = () => lotes.lotes[0].estado;

  beforeEach(() => {
    casos = new CasosMoraFake();
    lotes = new LotesCorteFake();
    cartera = new CarteraMoraFake();
    mensajeria = new MensajeriaClienteFake();
    eventos = new CobranzaEventosFake();
    pppoe = new PppoeProvisionamientoFake(cartera);
    reloj = new RelojFijo(JORNADA);
    corteActivo = true;
    modoActual = ModoCorteZona.CON_APROBACION;
    avisosOficina = [];
    confirmaciones = [];
  });

  describe('aprobar y ejecutar', () => {
    it('sin aprobar no se corta a nadie', async () => {
      await loteCon([{ id: 1 }]);
      const r = await ejecutar();
      expect(r.resultado).toBe('NADA_QUE_HACER');
      expect(pppoe.suspensiones).toHaveLength(0);
    });

    it('con el interruptor apagado no toca nada', async () => {
      await loteCon([{ id: 1 }]);
      await aprobar();
      corteActivo = false;

      expect((await ejecutar()).resultado).toBe('APAGADO');
      expect(pppoe.suspensiones).toHaveLength(0);
      expect(estadoLote()).toBe(EstadoLoteCorte.APROBADO);
    });

    it('no se aprueba si la zona dejó de cortar, ni dos veces', async () => {
      await loteCon([{ id: 1 }]);
      modoActual = ModoCorteZona.SOLO_LISTA;
      await expect(aprobar()).rejects.toThrow(CobranzaModoNoPermitidoError);

      modoActual = ModoCorteZona.CON_APROBACION;
      await aprobar();
      expect(lotes.lotes[0].aprobadoPorId).toBe(USUARIO);
      await expect(aprobar()).rejects.toThrow(CobranzaLoteEstadoInvalidoError);
    });

    it('sin la contraseña correcta no se aprueba el lote', async () => {
      await loteCon([{ id: 1 }]);

      await expect(aprobar('equivocada')).rejects.toThrow('credenciales');

      expect(confirmaciones).toEqual([[USUARIO, 'equivocada']]);
      expect(estadoLote()).toBe(EstadoLoteCorte.PENDIENTE_APROBACION);
    });

    it('sin la contraseña correcta no se reintenta el cliente', async () => {
      await loteCon([{ id: 1 }]);
      await aprobar();
      pppoe.fallos.set(11, 'COMANDO_RECHAZADO');
      await ejecutar();
      await ejecutar();

      await expect(reintentar(1, 'equivocada')).rejects.toThrow('credenciales');

      expect(lotes.fila(1)).toMatchObject({
        estado: EstadoRenglonCorte.FALLIDO,
        intentos: 2,
      });
    });

    it('suspende con clave y motivo, encola el aviso y avisa a la oficina', async () => {
      await loteCon([{ id: 1 }]);
      await aprobar();

      const r = await ejecutar();

      expect(r).toMatchObject({ resultado: 'EJECUTADO', errores: [] });
      expect(r.conteo).toEqual({ SUSPENDIDO: 1 });
      expect(pppoe.suspensiones[0]).toMatchObject({
        cuentaPppoeId: 11,
        claveIdempotencia: 'CORTE:renglon-1:1',
        motivo:
          'Corte por mora: 2 facturas vencidas, aviso de mora del 1-mar, 5 días de gracia.',
        actor: { origen: 'COBRANZA_AUTOMATICA', iniciadoPorId: null },
      });
      expect(estados()).toEqual([EstadoRenglonCorte.SUSPENDIDO]);
      expect(estadoLote()).toBe(EstadoLoteCorte.COMPLETADO);
      expect(casos.fila(1).estado).toBe(EstadoCasoMora.SUSPENDIDO);
      expect(mensajeria.encoladas).toEqual([
        expect.objectContaining({
          claveIdempotencia: 'SUSPENSION:renglon-1',
          tipo: TipoComunicacion.SUSPENSION,
          plantilla: 'suspension',
          variables: ['Cliente 1', '2', 'Q300.00'],
          renglonCorteId: 1,
        }),
      ]);
      expect(avisosOficina).toEqual([
        { loteId: 1, suspendidos: 1, conProblema: 0 },
      ]);
      expect(lotes.eventos.map((e) => e.tipo)).toEqual([
        TipoEventoLoteCorte.APROBADO,
        TipoEventoLoteCorte.EJECUCION_INICIADA,
        TipoEventoLoteCorte.EJECUCION_TERMINADA,
      ]);
      expect((await ejecutar()).resultado).toBe('NADA_QUE_HACER');
    });

    it('revalida antes de cortar: quien pagó, fue excluido o ya no tiene cuenta', async () => {
      await loteCon([{ id: 1 }, { id: 2 }, { id: 3 }]);
      await aprobar();
      cartera.debe(1, 1);
      cartera.actualizar(2, { excluidoDelCorte: true });
      cartera.accesos.delete(3);

      const r = await ejecutar();

      expect(pppoe.suspensiones).toHaveLength(0);
      expect(r.conteo).toEqual({ PAGADO: 1, OMITIDO: 2 });
      expect(estados()).toEqual([
        EstadoRenglonCorte.OMITIDO_PAGADO,
        EstadoRenglonCorte.OMITIDO_NO_APLICA,
        EstadoRenglonCorte.SIN_CUENTA_PPPOE,
      ]);
      expect(casos.fila(1)).toMatchObject({
        estado: EstadoCasoMora.RESUELTO,
        motivoCierre: MotivoCierreCasoMora.PAGO,
      });
      expect(casos.fila(2).motivoCierre).toBe(
        MotivoCierreCasoMora.EXCLUIDO_MANUAL,
      );
      expect(casos.fila(3).estado).toBe(EstadoCasoMora.ABIERTO);
      expect(estadoLote()).toBe(EstadoLoteCorte.COMPLETADO);
      expect(avisosOficina).toHaveLength(0);
    });

    it('si un router no responde no intenta los demás de ese router', async () => {
      await loteCon([
        { id: 1, router: 7 },
        { id: 2, router: 7 },
        { id: 3, router: 8 },
      ]);
      await aprobar();
      pppoe.fallos.set(11, 'HOST_INALCANZABLE');

      const r = await ejecutar();

      expect(pppoe.suspensiones.map((s) => s.cuentaPppoeId)).toEqual([11, 31]);
      expect(r.conteo).toEqual({ BLOQUEADO: 2, SUSPENDIDO: 1 });
      expect(estados()).toEqual([
        EstadoRenglonCorte.BLOQUEADO_ROUTER,
        EstadoRenglonCorte.BLOQUEADO_ROUTER,
        EstadoRenglonCorte.SUSPENDIDO,
      ]);
      expect(lotes.fila(1).errorCodigo).toBe(
        CodigoRenglonCorte.ROUTER_SIN_RESPUESTA,
      );
      expect(estadoLote()).toBe(EstadoLoteCorte.COMPLETADO_CON_PENDIENTES);
      expect(casos.fila(1).estado).toBe(EstadoCasoMora.EN_COLA);
    });

    it('reintenta sobre la operación fallida hasta el máximo de la zona', async () => {
      await loteCon([{ id: 1 }]);
      await aprobar();
      pppoe.fallos.set(11, 'COMANDO_RECHAZADO');

      await ejecutar();
      await ejecutar();
      const tercera = await ejecutar();

      expect(pppoe.suspensiones).toHaveLength(1);
      expect(pppoe.reintentos).toEqual([
        expect.objectContaining({
          operacionId: 1,
          claveIdempotencia: 'CORTE:renglon-1:2',
        }),
      ]);
      expect(tercera.resultado).toBe('NADA_QUE_HACER');
      expect(lotes.fila(1)).toMatchObject({
        estado: EstadoRenglonCorte.FALLIDO,
        intentos: 2,
        pppoeOperacionId: 2,
        errorCodigo: CodigoRenglonCorte.PPPOE_FALLIDA,
      });

      // El reintento manual lo deja pasar otra vez, sin repetir la clave.
      pppoe.fallos.clear();
      await reintentar(1);
      await ejecutar();
      expect(pppoe.reintentos[1].claveIdempotencia).toBe('CORTE:renglon-1:3');
      expect(estados()).toEqual([EstadoRenglonCorte.SUSPENDIDO]);
      expect(estadoLote()).toBe(EstadoLoteCorte.COMPLETADO);
    });

    it('retoma un corte abandonado con la misma clave, sin repetirlo', async () => {
      await loteCon([{ id: 1 }]);
      await aprobar();
      // El proceso murió después de que el router confirmó.
      const lote = (await lotes.findById(1))!;
      lote.iniciarEjecucion(reloj.ahora());
      await lotes.guardar(lote, EstadoLoteCorte.APROBADO);
      const [renglon] = await lotes.renglones(1);
      renglon.iniciar(reloj.ahora());
      await lotes.guardarRenglon(renglon, EstadoRenglonCorte.PENDIENTE);
      await pppoe.suspenderServicio({
        empresaId: 1,
        cuentaPppoeId: 11,
        claveIdempotencia: 'CORTE:renglon-1:1',
        motivo: 'Corte previo',
        actor: { origen: 'COBRANZA_AUTOMATICA' as never, iniciadoPorId: null },
      });

      expect((await ejecutar()).resultado).toBe('NADA_QUE_HACER');
      reloj.establecer(new Date('2027-03-06T16:45:00Z'));
      await ejecutar();

      expect(pppoe.suspensiones[1].claveIdempotencia).toBe('CORTE:renglon-1:1');
      expect(lotes.fila(1)).toMatchObject({
        estado: EstadoRenglonCorte.SUSPENDIDO,
        intentos: 1,
      });
      expect(estadoLote()).toBe(EstadoLoteCorte.COMPLETADO);
    });

    it('fuera de la ventana se detiene y deja pendientes', async () => {
      await loteCon([{ id: 1 }, { id: 2 }]);
      await aprobar();
      let quedan = 1;

      const r = await ejecutar(() => quedan-- > 0);

      expect(r.interrumpido).toBe(true);
      expect(estados()).toEqual([
        EstadoRenglonCorte.SUSPENDIDO,
        EstadoRenglonCorte.PENDIENTE,
      ]);
      expect(estadoLote()).toBe(EstadoLoteCorte.COMPLETADO_CON_PENDIENTES);
      await ejecutar();
      expect(estadoLote()).toBe(EstadoLoteCorte.COMPLETADO);
    });

    it('lista como ejecutable solo lo aprobado en zonas que cortan', async () => {
      await loteCon([{ id: 1 }]);
      const listar = (z: ConfiguracionCorteZonaReadModel) =>
        new ListarLotesPorEjecutarUseCase(lotes, config(), reloj).execute(z);

      expect((await listar(zona())).loteIds).toEqual([]);
      await aprobar();
      expect((await listar(zona())).loteIds).toEqual([1]);
      expect((await listar(zona(ModoCorteZona.SOLO_LISTA))).loteIds).toEqual(
        [],
      );
    });
  });

  describe('excluir y cancelar', () => {
    it('excluir saca al cliente y su caso vuelve a abierto', async () => {
      await loteCon([{ id: 1 }, { id: 2 }]);
      await excluir(1);
      await aprobar();
      await ejecutar();

      expect(lotes.fila(1)).toMatchObject({
        estado: EstadoRenglonCorte.EXCLUIDO,
        excluidoPorId: USUARIO,
        motivoExclusion: 'Prometió pagar',
      });
      expect(casos.fila(1).estado).toBe(EstadoCasoMora.ABIERTO);
      expect(pppoe.suspensiones.map((s) => s.cuentaPppoeId)).toEqual([21]);
      await expect(excluir(1)).rejects.toThrow(
        CobranzaRenglonEstadoInvalidoError,
      );
      await expect(excluir(99)).rejects.toThrow(
        CobranzaRenglonNoEncontradoError,
      );
    });

    it('excluir el último pendiente cierra el lote', async () => {
      await loteCon([{ id: 1 }]);
      await aprobar();
      pppoe.fallos.set(11, 'COMANDO_RECHAZADO');
      await ejecutar();

      await excluir(1);

      expect(estadoLote()).toBe(EstadoLoteCorte.COMPLETADO);
    });

    it('cancelar el lote libera todos sus casos', async () => {
      await loteCon([{ id: 1 }, { id: 2 }]);
      await cancelarLote();

      expect(estadoLote()).toBe(EstadoLoteCorte.CANCELADO);
      expect(estados()).toEqual([
        EstadoRenglonCorte.EXCLUIDO,
        EstadoRenglonCorte.EXCLUIDO,
      ]);
      expect(casos.filas.map((c) => c.estado)).toEqual([
        EstadoCasoMora.ABIERTO,
        EstadoCasoMora.ABIERTO,
      ]);
      await expect(cancelarLote()).rejects.toThrow(
        CobranzaLoteEstadoInvalidoError,
      );
      await expect(excluir(1)).rejects.toThrow(CobranzaLoteEstadoInvalidoError);
    });

    it('no se reintenta lo que no falló', async () => {
      await loteCon([{ id: 1 }]);
      await aprobar();
      await expect(reintentar(1)).rejects.toThrow(
        CobranzaRenglonEstadoInvalidoError,
      );
    });
  });

  describe('liberar lotes', () => {
    it('vence el que nadie aprobó ese día, no el de hoy', async () => {
      await loteCon([{ id: 1 }]);
      expect((await liberar(zona(), HOY)).cancelados).toBe(0);

      expect((await liberar(zona(), MANANA)).cancelados).toBe(1);
      expect(lotes.lotes[0]).toMatchObject({
        estado: EstadoLoteCorte.CANCELADO,
        canceladoPorId: null,
        motivoCancelacion: MOTIVO_VENCIDO,
      });
      expect(casos.fila(1).estado).toBe(EstadoCasoMora.ABIERTO);
    });

    it('un lote aprobado no vence', async () => {
      await loteCon([{ id: 1 }]);
      await aprobar();
      expect((await liberar(zona(), MANANA)).cancelados).toBe(0);
    });

    it('si la zona dejó de cortar cancela sus lotes', async () => {
      await loteCon([{ id: 1 }]);
      await aprobar();

      await liberar(null);

      expect(lotes.lotes[0].motivoCancelacion).toBe(MOTIVO_ZONA_NO_CORTA);
      expect(casos.fila(1).estado).toBe(EstadoCasoMora.ABIERTO);
    });

    it('cierra a quien pagó después de agotar los intentos', async () => {
      await loteCon([{ id: 1 }]);
      await aprobar();
      pppoe.fallos.set(11, 'COMANDO_RECHAZADO');
      await ejecutar();
      await ejecutar();
      cartera.debe(1, 0);

      const r = await liberar(zona(), MANANA);

      expect(r.descartados).toBe(1);
      expect(estados()).toEqual([EstadoRenglonCorte.OMITIDO_PAGADO]);
      expect(casos.fila(1).estado).toBe(EstadoCasoMora.RESUELTO);
      expect(estadoLote()).toBe(EstadoLoteCorte.COMPLETADO);
    });
  });
});
