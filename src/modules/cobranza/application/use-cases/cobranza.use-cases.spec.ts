import { RelojFijo } from 'src/common/reloj/reloj-fijo';
import { UnidadDeTrabajoEnMemoria } from 'src/common/transaccion/unidad-de-trabajo-en-memoria';
import {
  EstadoComunicacion,
  TipoComunicacion,
} from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';
import {
  ConfiguracionCorteZonaReadModel,
  ModoCorteZona,
} from 'src/modules/zona-facturacion/public/zona-facturacion.types';
import { CasoMoraEntity } from '../../domain/entities/caso-mora.entity';
import {
  EstadoAvisoMora,
  EstadoCasoMora,
  MotivoCierreCasoMora,
} from '../../domain/enums/caso-mora.enum';
import {
  EstadoLoteCorte,
  EstadoRenglonCorte,
  ModoLoteCorte,
} from '../../domain/enums/lote-corte.enum';
import {
  CobranzaCasoEstadoInvalidoError,
  CobranzaCasoNoEncontradoError,
  CobranzaPlantillaNoConfiguradaError,
} from '../../domain/errors/cobranza.errors';
import { CobranzaQueryPort } from '../../domain/ports/cobranza-query.port';
import { CasoMoraDetalle } from '../../domain/read-models/caso-mora.read-model';
import { CarteraMoraFake } from '../../test/fakes/cartera-mora.fake';
import { CasosMoraFake } from '../../test/fakes/casos-mora.fake';
import { CobranzaEventosFake } from '../../test/fakes/cobranza-eventos.fake';
import { LotesCorteFake } from '../../test/fakes/lotes-corte.fake';
import { MensajeriaClienteFake } from '../../test/fakes/mensajeria-cliente.fake';
import {
  AVISO_FALLIDO,
  ActualizarAvisosMoraService,
} from '../services/actualizar-avisos-mora.service';
import { ArmarLoteCorteUseCase } from './armar-lote-corte.use-case';
import { CancelarCasoMoraUseCase } from './cancelar-caso-mora.use-case';
import { EvaluarMoraZonaUseCase } from './evaluar-mora-zona.use-case';

/** 10:30 de Guatemala del 6 de marzo. */
const JORNADA = '2027-03-06T16:30:00Z';
const HOY = '2027-03-06';
const PLANTILLA = 'aviso_mora';

const zona = (
  modoCorte: ModoCorteZona,
  cambios: Partial<ConfiguracionCorteZonaReadModel> = {},
): ConfiguracionCorteZonaReadModel => ({
  zonaId: 1,
  modoCorte,
  facturasVencidasCorte: 2,
  diasGraciaCorte: 5,
  maxReintentosCorte: 3,
  ...cambios,
});

describe('casos de uso de cobranza', () => {
  let casos: CasosMoraFake;
  let lotes: LotesCorteFake;
  let cartera: CarteraMoraFake;
  let mensajeria: MensajeriaClienteFake;
  let eventos: CobranzaEventosFake;
  let reloj: RelojFijo;
  let plantilla: string | null;

  const avisos = () =>
    new ActualizarAvisosMoraService(casos, mensajeria, reloj);
  const evaluar = () =>
    new EvaluarMoraZonaUseCase(
      casos,
      cartera,
      mensajeria,
      new UnidadDeTrabajoEnMemoria(),
      {
        plantillaAvisoMora: plantilla,
        plantillaSuspension: null,
        plantillaReactivacion: 'reactivacion',
        corteActivo: false,
      },
      reloj,
      avisos(),
    );
  const armar = () =>
    new ArmarLoteCorteUseCase(
      casos,
      lotes,
      cartera,
      new UnidadDeTrabajoEnMemoria(),
      eventos,
      reloj,
      avisos(),
    );
  const evaluarHoy = (z: ConfiguracionCorteZonaReadModel, fecha = HOY) =>
    evaluar().execute({
      zona: z,
      fechaOperativa: fecha,
      continuar: () => true,
    });

  beforeEach(() => {
    casos = new CasosMoraFake();
    lotes = new LotesCorteFake();
    cartera = new CarteraMoraFake();
    mensajeria = new MensajeriaClienteFake();
    eventos = new CobranzaEventosFake();
    reloj = new RelojFijo(JORNADA);
    plantilla = PLANTILLA;
  });

  describe('EvaluarMoraZonaUseCase', () => {
    it('con la zona desactivada no hace nada', async () => {
      cartera.sembrar(1, 3);
      const r = await evaluarHoy(zona(ModoCorteZona.DESACTIVADO));
      expect(r.abiertos).toBe(0);
      expect(casos.filas).toHaveLength(0);
    });

    it('en modo real sin plantilla de aviso falla la etapa de la zona', async () => {
      plantilla = null;
      cartera.sembrar(1, 3);
      await expect(
        evaluarHoy(zona(ModoCorteZona.CON_APROBACION)),
      ).rejects.toThrow(CobranzaPlantillaNoConfiguradaError);
      expect(casos.filas).toHaveLength(0);
    });

    it('abre un caso por moroso con su aviso de mora encolado', async () => {
      cartera.sembrar(1, 2);
      cartera.sembrar(2, 1);
      cartera.sembrar(3, 4, { activo: false });
      cartera.sembrar(4, 4, { facturacionZonaId: 2 });

      const r = await evaluarHoy(zona(ModoCorteZona.CON_APROBACION));

      expect(r).toMatchObject({ evaluados: 2, abiertos: 1, errores: [] });
      expect(casos.filas).toHaveLength(1);
      expect(casos.fila(1)).toMatchObject({
        clienteId: 1,
        estado: EstadoCasoMora.ABIERTO,
        estadoAviso: EstadoAvisoMora.PENDIENTE,
        facturasVencidas: 2,
        montoVencido: 300,
        umbralAplicado: 2,
        diasGraciaAplicados: 5,
        cortarDesde: null,
      });
      expect(mensajeria.encoladas).toEqual([
        {
          claveIdempotencia: 'AVISO_MORA:caso-1',
          clienteId: 1,
          tipo: TipoComunicacion.AVISO_MORA,
          plantilla: PLANTILLA,
          variables: ['Cliente 1', '2', 'Q300.00', '5'],
          casoMoraId: 1,
        },
      ]);
    });

    it('no abre otro caso a quien ya tiene uno', async () => {
      cartera.sembrar(1, 2);
      await evaluarHoy(zona(ModoCorteZona.CON_APROBACION));
      const r = await evaluarHoy(zona(ModoCorteZona.CON_APROBACION));
      expect(r.abiertos).toBe(0);
      expect(casos.filas).toHaveLength(1);
      expect(mensajeria.encoladas).toHaveLength(1);
    });

    it('en solo lista no avisa y la gracia corre desde hoy', async () => {
      plantilla = null;
      cartera.sembrar(1, 2);

      await evaluarHoy(zona(ModoCorteZona.SOLO_LISTA));

      expect(casos.fila(1)).toMatchObject({
        estadoAviso: EstadoAvisoMora.OMITIDO_SIMULACION,
        cortarDesde: '2027-03-11',
      });
      expect(mensajeria.encoladas).toHaveLength(0);
    });

    it('fija el corte desde la fecha de Guatemala del envío', async () => {
      cartera.sembrar(1, 2);
      await evaluarHoy(zona(ModoCorteZona.CON_APROBACION));
      // 21:00 del 6 de marzo en Guatemala (ya es 7 en UTC).
      mensajeria.marcar('AVISO_MORA:caso-1', EstadoComunicacion.ENVIADA, {
        enviadaEn: new Date('2027-03-07T03:00:00Z'),
      });
      reloj.avanzar({ dias: 1 });

      const r = await evaluarHoy(
        zona(ModoCorteZona.CON_APROBACION),
        '2027-03-07',
      );

      expect(r.avisosActualizados).toBe(1);
      expect(casos.fila(1)).toMatchObject({
        estadoAviso: EstadoAvisoMora.ENVIADO,
        cortarDesde: '2027-03-11',
      });
    });

    it.each([
      EstadoComunicacion.NO_ENTREGABLE,
      EstadoComunicacion.SIN_CONFIRMAR,
    ])('aviso %s: sin aviso, corte desde el primer intento', async (estado) => {
      cartera.sembrar(1, 2);
      await evaluarHoy(zona(ModoCorteZona.CON_APROBACION));
      mensajeria.marcar('AVISO_MORA:caso-1', estado, {
        primerIntentoEn: new Date(JORNADA),
      });

      await evaluarHoy(zona(ModoCorteZona.CON_APROBACION), '2027-03-07');

      expect(casos.fila(1)).toMatchObject({
        estadoAviso: EstadoAvisoMora.NO_ENTREGABLE,
        avisoPrimerIntentoEn: new Date(JORNADA),
        cortarDesde: '2027-03-11',
      });
    });

    it('un aviso fallido deja el caso sin fecha de corte y lo informa', async () => {
      cartera.sembrar(1, 2);
      await evaluarHoy(zona(ModoCorteZona.CON_APROBACION));
      mensajeria.marcar('AVISO_MORA:caso-1', EstadoComunicacion.FALLIDA);

      const r = await evaluarHoy(zona(ModoCorteZona.CON_APROBACION));

      expect(r.errores).toEqual([
        { referencia: 'caso-1', codigo: AVISO_FALLIDO },
      ]);
      expect(casos.fila(1).cortarDesde).toBeNull();
    });

    it('cierra por pago, exclusión o porque ya no es elegible', async () => {
      for (const id of [1, 2, 3, 4]) cartera.sembrar(id, 2);
      await evaluarHoy(zona(ModoCorteZona.SOLO_LISTA));
      cartera.debe(1, 1);
      cartera.actualizar(2, { excluidoDelCorte: true });
      cartera.actualizar(3, { activo: false });

      const r = await evaluarHoy(zona(ModoCorteZona.SOLO_LISTA), '2027-03-07');

      expect(r.cerrados).toEqual({
        [MotivoCierreCasoMora.PAGO]: 1,
        [MotivoCierreCasoMora.EXCLUIDO_MANUAL]: 1,
        [MotivoCierreCasoMora.CLIENTE_NO_ELEGIBLE]: 1,
      });
      expect(casos.fila(1)).toMatchObject({
        estado: EstadoCasoMora.RESUELTO,
        motivoCierre: MotivoCierreCasoMora.PAGO,
      });
      expect(casos.fila(2).estado).toBe(EstadoCasoMora.CANCELADO);
      expect(casos.fila(3).estado).toBe(EstadoCasoMora.CANCELADO);
      expect(casos.fila(4).estado).toBe(EstadoCasoMora.ABIERTO);
    });

    it('al pasar de solo lista a real, cancela lo simulado y reabre con aviso real', async () => {
      cartera.sembrar(1, 2);
      await evaluarHoy(zona(ModoCorteZona.SOLO_LISTA));

      const r = await evaluarHoy(
        zona(ModoCorteZona.CON_APROBACION),
        '2027-04-06',
      );

      expect(r.cerrados).toEqual({
        [MotivoCierreCasoMora.CAMBIO_MODO_ZONA]: 1,
      });
      expect(r.abiertos).toBe(1);
      expect(casos.fila(1).estado).toBe(EstadoCasoMora.CANCELADO);
      expect(casos.fila(2)).toMatchObject({
        clienteId: 1,
        estadoAviso: EstadoAvisoMora.PENDIENTE,
        cortarDesde: null,
      });
      expect(mensajeria.encoladas.map((e) => e.claveIdempotencia)).toEqual([
        'AVISO_MORA:caso-2',
      ]);
    });

    it('un error con un cliente se anota y sigue con los demás', async () => {
      cartera.sembrar(1, 2);
      cartera.sembrar(2, 2);
      mensajeria.fallarAlEncolar = true;

      const r = await evaluarHoy(zona(ModoCorteZona.CON_APROBACION));

      expect(r.errores).toEqual([
        { referencia: 'cliente-1', codigo: 'ERROR_INTERNO' },
        { referencia: 'cliente-2', codigo: 'ERROR_INTERNO' },
      ]);
    });

    it('para cuando se pierde el candado o la ventana', async () => {
      cartera.sembrar(1, 2);
      const r = await evaluar().execute({
        zona: zona(ModoCorteZona.SOLO_LISTA),
        fechaOperativa: HOY,
        continuar: () => false,
      });
      expect(r.interrumpida).toBe(true);
      expect(casos.filas).toHaveLength(0);
    });
  });

  describe('ArmarLoteCorteUseCase', () => {
    const armarHoy = (z: ConfiguracionCorteZonaReadModel, fecha: string) =>
      armar().execute({ zona: z, fechaOperativa: fecha });

    it('en solo lista arma una simulación completada y no vuelve a listar al mismo', async () => {
      plantilla = null;
      cartera.sembrar(1, 2);
      cartera.conCuenta(1);
      cartera.sembrar(2, 2);
      await evaluarHoy(zona(ModoCorteZona.SOLO_LISTA));

      expect(
        await armarHoy(zona(ModoCorteZona.SOLO_LISTA), '2027-03-10'),
      ).toMatchObject({
        resultado: 'SIN_CASOS',
      });

      const r = await armarHoy(zona(ModoCorteZona.SOLO_LISTA), '2027-03-11');
      expect(r).toMatchObject({
        resultado: 'ARMADO',
        loteId: 1,
        modo: ModoLoteCorte.SIMULACION,
        estado: EstadoLoteCorte.COMPLETADO,
        renglones: {
          [EstadoRenglonCorte.SIMULADO]: 1,
          [EstadoRenglonCorte.SIN_CUENTA_PPPOE]: 1,
        },
      });
      expect(lotes.delLote(1)[0]).toMatchObject({
        clienteId: 1,
        cuentaPppoeId: 11,
        mikrotikRouterId: 7,
      });
      expect(casos.fila(1).estado).toBe(EstadoCasoMora.EN_COLA);
      expect(casos.fila(2).estado).toBe(EstadoCasoMora.ABIERTO);
      expect(eventos.lotes).toEqual([{ loteId: 1 }]);

      expect(
        await armarHoy(zona(ModoCorteZona.SOLO_LISTA), '2027-03-11'),
      ).toMatchObject({ resultado: 'YA_ARMADO' });
      const otroDia = await armarHoy(
        zona(ModoCorteZona.SOLO_LISTA),
        '2027-03-12',
      );
      expect(otroDia.renglones).toEqual({
        [EstadoRenglonCorte.SIN_CUENTA_PPPOE]: 1,
      });
    });

    it('un caso simulado listado se resuelve si paga', async () => {
      cartera.sembrar(1, 2);
      cartera.conCuenta(1);
      await evaluarHoy(zona(ModoCorteZona.SOLO_LISTA));
      await armarHoy(zona(ModoCorteZona.SOLO_LISTA), '2027-03-11');
      cartera.debe(1, 0);

      await evaluarHoy(zona(ModoCorteZona.SOLO_LISTA), '2027-03-12');

      expect(casos.fila(1).estado).toBe(EstadoCasoMora.RESUELTO);
    });

    it('en real solo entra con aviso y gracia cumplida, y espera aprobación', async () => {
      cartera.sembrar(1, 2);
      cartera.conCuenta(1);
      cartera.sembrar(2, 2);
      cartera.conCuenta(2);
      await evaluarHoy(zona(ModoCorteZona.CON_APROBACION));
      mensajeria.marcar('AVISO_MORA:caso-1', EstadoComunicacion.ENVIADA, {
        enviadaEn: new Date(JORNADA),
      });

      const r = await armarHoy(
        zona(ModoCorteZona.CON_APROBACION),
        '2027-03-11',
      );

      expect(r).toMatchObject({
        resultado: 'ARMADO',
        modo: ModoLoteCorte.REAL,
        estado: EstadoLoteCorte.PENDIENTE_APROBACION,
        renglones: { [EstadoRenglonCorte.PENDIENTE]: 1 },
      });
      expect(casos.fila(1).estado).toBe(EstadoCasoMora.EN_COLA);
      expect(casos.fila(2)).toMatchObject({
        estado: EstadoCasoMora.ABIERTO,
        estadoAviso: EstadoAvisoMora.PENDIENTE,
      });
    });

    it('en automático el lote nace aprobado y copia "sin aviso"', async () => {
      cartera.sembrar(1, 2);
      cartera.conCuenta(1);
      await evaluarHoy(zona(ModoCorteZona.AUTOMATICO));
      mensajeria.marcar('AVISO_MORA:caso-1', EstadoComunicacion.NO_ENTREGABLE, {
        primerIntentoEn: new Date(JORNADA),
      });

      const r = await armarHoy(zona(ModoCorteZona.AUTOMATICO), '2027-03-11');

      expect(r.estado).toBe(EstadoLoteCorte.APROBADO);
      expect(lotes.delLote(1)[0]).toMatchObject({
        estado: EstadoRenglonCorte.PENDIENTE,
        sinAviso: true,
      });
    });

    it('un caso simulado no entra a un lote real', async () => {
      cartera.sembrar(1, 2);
      await evaluarHoy(zona(ModoCorteZona.SOLO_LISTA));
      const r = await armarHoy(
        zona(ModoCorteZona.CON_APROBACION),
        '2027-03-11',
      );
      expect(r.resultado).toBe('SIN_CASOS');
    });
  });

  describe('CancelarCasoMoraUseCase', () => {
    const consultas = {
      findCaso: (id: number) =>
        Promise.resolve({ id } as unknown as CasoMoraDetalle),
    } as unknown as CobranzaQueryPort;
    const cancelar = () =>
      new CancelarCasoMoraUseCase(casos, consultas, eventos, reloj);

    const sembrarCaso = async (simulado: boolean) => {
      const caso = await casos.crear(
        CasoMoraEntity.abrir(
          {
            clienteId: 9,
            facturacionZonaId: 1,
            facturasVencidas: 2,
            montoVencido: 300,
            facturaMasAntiguaId: null,
            umbral: 2,
            diasGracia: 0,
            simulado,
            fechaOperativa: HOY,
          },
          reloj.ahora(),
        ),
      );
      return caso.id!;
    };

    it('cancela con motivo y avisa en vivo', async () => {
      const id = await sembrarCaso(false);
      const r = await cancelar().execute({
        casoId: id,
        usuarioId: 4,
        motivo: 'Arreglo de pago con la oficina',
      });
      expect(r.id).toBe(id);
      expect(casos.fila(id)).toMatchObject({
        estado: EstadoCasoMora.CANCELADO,
        motivoCierre: MotivoCierreCasoMora.CANCELADO_MANUAL,
        cerradoPorId: 4,
        comentarioCierre: 'Arreglo de pago con la oficina',
      });
      expect(eventos.casos).toEqual([{ casoId: id, clienteId: 9 }]);
    });

    it('no existe', async () => {
      await expect(
        cancelar().execute({
          casoId: 99,
          usuarioId: 4,
          motivo: 'Motivo válido',
        }),
      ).rejects.toThrow(CobranzaCasoNoEncontradoError);
    });

    it('ya cerrado no se cancela', async () => {
      const id = await sembrarCaso(false);
      const datos = { casoId: id, usuarioId: 4, motivo: 'Motivo válido' };
      await cancelar().execute(datos);
      await expect(cancelar().execute(datos)).rejects.toThrow(
        CobranzaCasoEstadoInvalidoError,
      );
    });
  });
});
