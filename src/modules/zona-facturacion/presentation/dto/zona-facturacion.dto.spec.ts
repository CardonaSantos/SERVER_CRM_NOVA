import { Type } from '@nestjs/common';
import { ValidacionGlobalPipe } from 'src/common/validacion/validacion-global.pipe';
import { DATOS_ZONA } from '../../test/fakes/zona-facturacion-repository.fake';
import { ActualizarZonaFacturacionDto } from './actualizar-zona-facturacion.dto';
import { ConfigurarCorteZonaFacturacionDto } from './configurar-corte-zona-facturacion.dto';
import { CrearZonaFacturacionDto } from './crear-zona-facturacion.dto';

describe('DTO de zonas de facturación', () => {
  const pipe = new ValidacionGlobalPipe();
  const validar = (metatype: Type, body: object) =>
    pipe.transform(body, { type: 'body', metatype });
  // El alta ya no envía la empresa: sale de la sesión.
  const alta = { ...DATOS_ZONA, empresaId: undefined };
  delete alta.empresaId;

  it('acepta el alta completa', async () => {
    await expect(validar(CrearZonaFacturacionDto, alta)).resolves.toBeTruthy();
  });

  it.each([
    'empresaId',
    'creadoEn',
    'whatsapp',
    'telegram',
    'horaRecordatorio',
    'clientesCount',
    'diaCorte',
    'suspenderTrasFacturas',
  ])('ya no admite %s', async (campo) => {
    await expect(
      validar(CrearZonaFacturacionDto, { ...alta, [campo]: 1 }),
    ).rejects.toThrow();
  });

  it.each([{ nombre: '  ' }, { diaPago: 32 }, { enviarRecordatorio: 'true' }])(
    'rechaza %p',
    async (cambio) => {
      await expect(
        validar(CrearZonaFacturacionDto, { ...alta, ...cambio }),
      ).rejects.toThrow();
    },
  );

  it('la edición acepta campos sueltos y ya no recibe el corte', async () => {
    await expect(
      validar(ActualizarZonaFacturacionDto, { diaPago: 12 }),
    ).resolves.toEqual({ diaPago: 12 });
    await expect(
      validar(ActualizarZonaFacturacionDto, { suspenderTrasFacturas: 2 }),
    ).rejects.toThrow();
  });

  it.each([{ nombre: null }, { diaPago: null }, { enviarAvisoPago: null }])(
    'la edición no admite %p',
    async (cambio) => {
      await expect(
        validar(ActualizarZonaFacturacionDto, cambio),
      ).rejects.toThrow();
    },
  );

  describe('configurar el corte', () => {
    const corte = (body: object) =>
      validar(ConfigurarCorteZonaFacturacionDto, {
        contrasenaActual: 'x',
        ...body,
      });

    it('acepta cambios sueltos y quitar facturas o gracia', async () => {
      await expect(
        corte({ modo: 'SOLO_LISTA', facturasVencidas: 2, diasGracia: 0 }),
      ).resolves.toMatchObject({ modo: 'SOLO_LISTA', diasGracia: 0 });
      await expect(
        corte({ facturasVencidas: null, diasGracia: null }),
      ).resolves.toBeTruthy();
    });

    it.each([
      { modo: 'OTRO' },
      { modo: null },
      { maxReintentos: null },
      { maxReintentos: 11 },
      { diasGracia: 31 },
      { facturasVencidas: 0 },
      { contrasenaActual: '' },
      { empresaId: 1 },
    ])('rechaza %p', async (body) => {
      await expect(corte(body)).rejects.toThrow();
    });
  });
});
