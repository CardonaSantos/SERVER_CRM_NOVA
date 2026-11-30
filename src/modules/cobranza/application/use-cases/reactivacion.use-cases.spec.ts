import { RelojFijo } from 'src/common/reloj/reloj-fijo';
import { TipoComunicacion } from 'src/modules/mensajeria-cliente/public/mensajeria-cliente.types';
import { CasoMoraEntity } from '../../domain/entities/caso-mora.entity';
import {
  EstadoCasoMora,
  MotivoCierreCasoMora,
} from '../../domain/enums/caso-mora.enum';
import { CarteraMoraFake } from '../../test/fakes/cartera-mora.fake';
import { CasosMoraFake } from '../../test/fakes/casos-mora.fake';
import { CobranzaEventosFake } from '../../test/fakes/cobranza-eventos.fake';
import { MensajeriaClienteFake } from '../../test/fakes/mensajeria-cliente.fake';
import { CobranzaConfig } from '../ports/cobranza-config.port';
import { EncolarReactivacionUseCase } from './encolar-reactivacion.use-case';
import { ReconciliarSuspendidosUseCase } from './reconciliar-suspendidos.use-case';

/** 10:30 de Guatemala del 6 de marzo. */
const AHORA = new Date('2027-03-06T16:30:00Z');
const HOY = '2027-03-06';

const config = (plantillaReactivacion: string | null): CobranzaConfig => ({
  plantillaAvisoMora: 'aviso',
  plantillaSuspension: 'suspension',
  plantillaReactivacion,
  corteActivo: false,
});

describe('reconciliación de suspendidos y reactivación', () => {
  let casos: CasosMoraFake;
  let cartera: CarteraMoraFake;
  let eventos: CobranzaEventosFake;
  let mensajeria: MensajeriaClienteFake;
  let avisos: Array<{ clienteId: number; periodo: string }>;

  const suspendido = (clienteId: number): number => {
    const caso = CasoMoraEntity.abrir(
      {
        clienteId,
        facturacionZonaId: 1,
        facturasVencidas: 2,
        montoVencido: 300,
        facturaMasAntiguaId: null,
        umbral: 2,
        diasGracia: 5,
        simulado: false,
        fechaOperativa: '2027-02-20',
      },
      AHORA,
    );
    const id = casos.filas.length + 1;
    casos.filas.push({
      ...caso.toPrimitives(),
      id,
      estado: EstadoCasoMora.SUSPENDIDO,
    });
    return id;
  };

  const reconciliar = (continuar = () => true) =>
    new ReconciliarSuspendidosUseCase(
      casos,
      cartera,
      {
        loteEjecutado: async () => {},
        reactivadoSinFactura: async (d) => {
          avisos.push(d);
        },
      },
      eventos,
      new RelojFijo(AHORA),
    ).execute({ fechaOperativa: HOY, continuar });

  beforeEach(() => {
    casos = new CasosMoraFake();
    cartera = new CarteraMoraFake();
    eventos = new CobranzaEventosFake();
    mensajeria = new MensajeriaClienteFake();
    avisos = [];
    // Zona 1: genera el día 1 y cobra el 5 (periodo del mes en curso).
    cartera.ciclos.set(1, { diaGeneracion: 1, diaPago: 5 });
  });

  describe('ReconciliarSuspendidos', () => {
    it('cierra REACTIVADO al reconectado y CLIENTE_NO_ELEGIBLE al que ya no es cliente; el que sigue suspendido no cambia', async () => {
      const reconectado = suspendido(1);
      const eliminado = suspendido(2);
      const desinstalado = suspendido(3);
      const sigue = suspendido(4);
      cartera.sembrar(1);
      cartera.sembrar(2, 0, { eliminado: true });
      cartera.sembrar(3, 0, { desinstalado: true, activo: false });
      cartera.sembrar(4, 2, { activo: false });
      cartera.facturas.add('1:202703');

      const r = await reconciliar();

      expect(r).toMatchObject({
        revisados: 4,
        cerrados: {
          [MotivoCierreCasoMora.REACTIVADO]: 1,
          [MotivoCierreCasoMora.CLIENTE_NO_ELEGIBLE]: 2,
        },
        sinFactura: 0,
        errores: [],
      });
      expect(casos.fila(reconectado)).toMatchObject({
        estado: EstadoCasoMora.RESUELTO,
        motivoCierre: MotivoCierreCasoMora.REACTIVADO,
        cerradoEn: AHORA,
      });
      expect(casos.fila(eliminado).estado).toBe(EstadoCasoMora.CANCELADO);
      expect(casos.fila(desinstalado).estado).toBe(EstadoCasoMora.CANCELADO);
      expect(casos.fila(sigue).estado).toBe(EstadoCasoMora.SUSPENDIDO);
      expect(eventos.casos).toHaveLength(3);
      expect(avisos).toEqual([]);
    });

    it('un cliente que ya no existe se cierra como no elegible', async () => {
      const id = suspendido(7);

      await reconciliar();

      expect(casos.fila(id).motivoCierre).toBe(
        MotivoCierreCasoMora.CLIENTE_NO_ELEGIBLE,
      );
    });

    it('avisa a la oficina si se reconectó después de la generación y no tiene la factura del periodo (C8)', async () => {
      suspendido(1);
      cartera.sembrar(1);

      const r = await reconciliar();

      expect(r.sinFactura).toBe(1);
      expect(avisos).toEqual([{ clienteId: 1, periodo: '202703' }]);
    });

    it('antes del día de generación no avisa: la generación lo factura', async () => {
      cartera.ciclos.set(1, { diaGeneracion: 10, diaPago: 15 });
      suspendido(1);
      cartera.sembrar(1);

      const r = await reconciliar();

      expect(r.sinFactura).toBe(0);
      expect(avisos).toEqual([]);
    });

    it('el reconectado que sigue en mora ya no tiene caso abierto: la evaluación le abre uno nuevo', async () => {
      suspendido(1);
      cartera.sembrar(1, 2);

      await reconciliar();

      expect(await casos.clientesConCasoAbierto([1])).toEqual(new Set());
    });

    it('sin candado o fuera de la ventana se detiene', async () => {
      const id = suspendido(1);
      cartera.sembrar(1);

      const r = await reconciliar(() => false);

      expect(r.interrumpida).toBe(true);
      expect(casos.fila(id).estado).toBe(EstadoCasoMora.SUSPENDIDO);
    });
  });

  describe('EncolarReactivacion', () => {
    const encolar = (plantilla: string | null = 'reactivacion') =>
      new EncolarReactivacionUseCase(cartera, mensajeria, config(plantilla));

    it('encola el mensaje con su clave y pide enviarlo en el momento', async () => {
      cartera.sembrar(1);

      const r = await encolar().execute({ operacionId: 77, clienteId: 1 });

      expect(r).toBe('ENCOLADA');
      expect(mensajeria.encoladas).toEqual([
        expect.objectContaining({
          claveIdempotencia: 'REACTIVACION:operacion-77',
          clienteId: 1,
          tipo: TipoComunicacion.REACTIVACION,
          plantilla: 'reactivacion',
          variables: ['Cliente 1'],
        }),
      ]);
      expect(mensajeria.enviadasAhora).toEqual([1]);
    });

    it('sin plantilla no registra nada', async () => {
      cartera.sembrar(1);

      const r = await encolar(null).execute({ operacionId: 77, clienteId: 1 });

      expect(r).toBe('SIN_PLANTILLA');
      expect(mensajeria.encoladas).toEqual([]);
      expect(mensajeria.enviadasAhora).toEqual([]);
    });

    it('con la clave ya registrada no vuelve a enviar', async () => {
      cartera.sembrar(1);
      jest
        .spyOn(mensajeria, 'encolarComunicacion')
        .mockResolvedValue({ comunicacionId: 5, creada: false });

      const r = await encolar().execute({ operacionId: 77, clienteId: 1 });

      expect(r).toBe('YA_REGISTRADA');
      expect(mensajeria.enviadasAhora).toEqual([]);
    });

    it('un cliente que no existe no recibe nada', async () => {
      const r = await encolar().execute({ operacionId: 77, clienteId: 9 });

      expect(r).toBe('CLIENTE_NO_ENCONTRADO');
      expect(mensajeria.encoladas).toEqual([]);
    });
  });
});
