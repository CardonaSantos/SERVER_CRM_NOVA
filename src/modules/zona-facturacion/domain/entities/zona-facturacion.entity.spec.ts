import { DATOS_ZONA } from '../../test/fakes/zona-facturacion-repository.fake';
import {
  ZonaFacturacionEliminadaError,
  ZonaFacturacionInvalidaError,
} from '../errors/zona-facturacion.errors';
import { ModoCorteZona } from '../enums/modo-corte-zona.enum';
import { ZonaFacturacionModoCorteNoPermitidoError } from '../errors/zona-facturacion.errors';
import { ZonaFacturacionEntity } from './zona-facturacion.entity';

const AHORA = new Date('2026-11-26T18:00:00Z');
const DESPUES = new Date('2026-11-27T18:00:00Z');
const UN_MES_DESPUES = new Date('2026-12-27T18:00:00Z');

describe('ZonaFacturacionEntity', () => {
  const nueva = () => ZonaFacturacionEntity.create(DATOS_ZONA, AHORA);

  it('nace activa, con el nombre recortado', () => {
    const zona = ZonaFacturacionEntity.create(
      { ...DATOS_ZONA, nombre: '  Zona norte  ' },
      AHORA,
    ).toPrimitives();

    expect(zona).toMatchObject({
      id: null,
      nombre: 'Zona norte',
      modoCorte: ModoCorteZona.DESACTIVADO,
      facturasVencidasCorte: null,
      diasGraciaCorte: null,
      maxReintentosCorte: 3,
      creadoEn: AHORA,
      eliminadoEn: null,
      eliminadoPorId: null,
    });
  });

  it.each([
    ['nombre', '   '],
    ['diaGeneracionFactura', 0],
    ['diaPago', 32],
    ['diaRecordatorio', 1.5],
    ['diaSegundoRecordatorio', -1],
  ])('rechaza %s = %p', (campo, valor) => {
    expect(() =>
      ZonaFacturacionEntity.create({ ...DATOS_ZONA, [campo]: valor }, AHORA),
    ).toThrow(ZonaFacturacionInvalidaError);
    expect(() => nueva().configurar({ [campo]: valor }, DESPUES)).toThrow(
      ZonaFacturacionInvalidaError,
    );
  });

  it('acepta los días 29 a 31', () => {
    expect(() =>
      ZonaFacturacionEntity.create(
        { ...DATOS_ZONA, diaGeneracionFactura: 31, diaPago: 30 },
        AHORA,
      ),
    ).not.toThrow();
  });

  it('configurar solo cambia lo que llega', () => {
    const zona = nueva();

    zona.configurar({ diaPago: 20, nombre: undefined }, DESPUES);

    expect(zona.toPrimitives()).toMatchObject({
      nombre: DATOS_ZONA.nombre,
      diaPago: 20,
      actualizadoEn: DESPUES,
    });
  });

  it('un registro anterior fuera de rango se puede leer y editar', () => {
    const zona = ZonaFacturacionEntity.hydrate({
      ...nueva().toPrimitives(),
      id: 4,
      facturasVencidasCorte: 40,
      diaRecordatorio: null,
    });

    zona.configurar({ nombre: 'Otra' }, DESPUES);

    expect(zona.toPrimitives()).toMatchObject({
      nombre: 'Otra',
      facturasVencidasCorte: 40,
      diaRecordatorio: null,
    });
  });

  it('eliminar la marca y ya no admite cambios', () => {
    const zona = nueva();

    zona.eliminar(7, DESPUES);

    expect(zona.isEliminada).toBe(true);
    expect(zona.toPrimitives()).toMatchObject({
      eliminadoEn: DESPUES,
      eliminadoPorId: 7,
    });
    expect(() => zona.eliminar(7, DESPUES)).toThrow(
      ZonaFacturacionEliminadaError,
    );
    expect(() => zona.configurar({ diaPago: 2 }, DESPUES)).toThrow(
      ZonaFacturacionEliminadaError,
    );
  });

  describe('configurar el corte', () => {
    const CON_PLANTILLAS = { plantillasCorteConfiguradas: true };
    const conCorte = () => {
      const zona = nueva();
      zona.configurarCorte(
        { facturasVencidasCorte: 2, diasGraciaCorte: 5 },
        CON_PLANTILLAS,
        7,
        DESPUES,
      );
      return zona;
    };
    const subir = (
      zona: ZonaFacturacionEntity,
      modo: ModoCorteZona,
      fecha = DESPUES,
    ) => zona.configurarCorte({ modoCorte: modo }, CON_PLANTILLAS, 7, fecha);

    it('guarda facturas, gracia y quién lo cambió', () => {
      expect(conCorte().toPrimitives()).toMatchObject({
        modoCorte: ModoCorteZona.DESACTIVADO,
        facturasVencidasCorte: 2,
        diasGraciaCorte: 5,
        corteConfiguradoPorId: 7,
        corteConfiguradoEn: DESPUES,
      });
    });

    it('sube un escalón a la vez y baja directo', () => {
      const zona = conCorte();

      expect(() => subir(zona, ModoCorteZona.CON_APROBACION)).toThrow(
        ZonaFacturacionModoCorteNoPermitidoError,
      );
      subir(zona, ModoCorteZona.SOLO_LISTA);
      subir(zona, ModoCorteZona.CON_APROBACION, UN_MES_DESPUES);
      subir(zona, ModoCorteZona.AUTOMATICO, UN_MES_DESPUES);
      subir(zona, ModoCorteZona.DESACTIVADO, UN_MES_DESPUES);

      expect(zona.toPrimitives().modoCorte).toBe(ModoCorteZona.DESACTIVADO);
    });

    it('guarda desde cuándo está en el modo y exige un mes en SOLO_LISTA', () => {
      const zona = conCorte();
      subir(zona, ModoCorteZona.SOLO_LISTA);
      expect(zona.toPrimitives().modoCorteDesde).toEqual(DESPUES);

      zona.configurarCorte({ diasGraciaCorte: 3 }, CON_PLANTILLAS, 7, AHORA);
      expect(zona.toPrimitives().modoCorteDesde).toEqual(DESPUES);

      const antes = new Date('2026-12-27T17:59:59Z');
      expect(() => subir(zona, ModoCorteZona.CON_APROBACION, antes)).toThrow(
        ZonaFacturacionModoCorteNoPermitidoError,
      );
      subir(zona, ModoCorteZona.CON_APROBACION, UN_MES_DESPUES);
      expect(zona.toPrimitives().modoCorteDesde).toEqual(UN_MES_DESPUES);
    });

    it('sin facturas vencidas o gracia no sale de DESACTIVADO', () => {
      expect(() => subir(nueva(), ModoCorteZona.SOLO_LISTA)).toThrow(
        ZonaFacturacionModoCorteNoPermitidoError,
      );

      const zona = conCorte();
      subir(zona, ModoCorteZona.SOLO_LISTA);
      expect(() =>
        zona.configurarCorte(
          { diasGraciaCorte: null },
          CON_PLANTILLAS,
          7,
          DESPUES,
        ),
      ).toThrow(ZonaFacturacionModoCorteNoPermitidoError);
    });

    it('sin plantillas de mora y suspensión no avisa ni corta, pero sí arma la lista', () => {
      const zona = conCorte();
      const sinPlantillas = { plantillasCorteConfiguradas: false };

      zona.configurarCorte(
        { modoCorte: ModoCorteZona.SOLO_LISTA },
        sinPlantillas,
        7,
        DESPUES,
      );
      expect(() =>
        zona.configurarCorte(
          { modoCorte: ModoCorteZona.CON_APROBACION },
          sinPlantillas,
          7,
          UN_MES_DESPUES,
        ),
      ).toThrow(ZonaFacturacionModoCorteNoPermitidoError);
    });

    it.each([
      [{ facturasVencidasCorte: 0 }],
      [{ facturasVencidasCorte: 13 }],
      [{ diasGraciaCorte: -1 }],
      [{ diasGraciaCorte: 31 }],
      [{ maxReintentosCorte: 0 }],
      [{ maxReintentosCorte: 11 }],
    ])('rechaza %p', (cambio) => {
      expect(() =>
        nueva().configurarCorte(cambio, CON_PLANTILLAS, 7, DESPUES),
      ).toThrow(ZonaFacturacionInvalidaError);
    });

    it('acepta gracia 0 y no se configura en una zona eliminada', () => {
      const zona = nueva();
      zona.configurarCorte({ diasGraciaCorte: 0 }, CON_PLANTILLAS, 7, DESPUES);
      expect(zona.toPrimitives().diasGraciaCorte).toBe(0);

      zona.eliminar(7, DESPUES);
      expect(() =>
        zona.configurarCorte(
          { diasGraciaCorte: 1 },
          CON_PLANTILLAS,
          7,
          DESPUES,
        ),
      ).toThrow(ZonaFacturacionEliminadaError);
    });
  });
});
