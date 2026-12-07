import { RolUsuario } from '@prisma/client';

import { ROLES_PERMITIDOS } from 'src/auth/decoradores/roles.decorator';
import {
  ROLES_ADMINISTRACION,
  ROLES_CREDITO,
  ROLES_OFICINA,
} from 'src/auth/roles/grupos-roles';
import { CAMPO_CONTRASENA } from 'src/auth/step-up/step-up.interceptor';

import { ContratoCreditoController } from '../modules/credito/presentation/http/contrato-credito.controller';
import { PlantillaLegalController } from '../modules/credito/presentation/http/plantilla-legal.controller';
import { ExpedienteCreditoController } from '../modules/credito/presentation/http/expediente-credito.controller';
import { CuotasPagoController } from './cuotas-pago/presentation/cuotas-pago.controller';
import { CrearCreditoDto } from '../modules/credito/presentation/dto/crear-credito.dto';
import {
  ContratoRetiradoController,
  CreditoClienteExpedienteController,
  CreditoController,
  CreditoCuotasController,
  PlantillaLegalRetiradaController,
} from './presentation/credito.controller';
import { CreditoController as CreditoLecturaController } from '../modules/credito/presentation/http/credito.controller';
import { CreditoPagosController } from '../modules/credito/presentation/http/credito-pagos.controller';

type Clase = { prototype: object };
const metodoDe = (c: Clase, metodo: string): object =>
  (c.prototype as Record<string, object>)[metodo];

const rolesDe = (c: Clase, metodo: string): RolUsuario[] | undefined =>
  Reflect.getMetadata(ROLES_PERMITIDOS, metodoDe(c, metodo)) ??
  Reflect.getMetadata(ROLES_PERMITIDOS, c);

/** Un guard de `@UseGuards` en el método: así se reconoce `@EndpointRetirado()`. */
const tieneGuard = (c: Clase, metodo: string): boolean =>
  (Reflect.getMetadata('__guards__', metodoDe(c, metodo)) ?? []).length > 0;

describe('Créditos: quién puede hacer qué', () => {
  it('los controladores de créditos exigen un rol (nada queda abierto a cualquier sesión)', () => {
    for (const c of [
      CreditoController,
      CuotasPagoController,
      CreditoLecturaController,
      CreditoPagosController,
      PlantillaLegalController,
      ContratoCreditoController,
      CreditoClienteExpedienteController,
      ContratoRetiradoController,
      PlantillaLegalRetiradaController,
      ExpedienteCreditoController,
    ]) {
      expect(Reflect.getMetadata(ROLES_PERMITIDOS, c)).toEqual(ROLES_CREDITO);
    }
  });

  it('el técnico y la tienda no ven créditos; el cobrador sí', () => {
    expect(ROLES_CREDITO).toContain(RolUsuario.COBRADOR);
    expect(ROLES_CREDITO).not.toContain(RolUsuario.TECNICO);
    expect(ROLES_CREDITO).not.toContain(RolUsuario.TIENDA);
  });

  it('eliminar un pago es de administración y pide la contraseña', () => {
    expect(rolesDe(CreditoPagosController, 'eliminarPago')).toEqual(
      ROLES_ADMINISTRACION,
    );
    expect(
      Reflect.getMetadata(
        CAMPO_CONTRASENA,
        CreditoPagosController.prototype.eliminarPago,
      ),
    ).toBe('contrasenaActual');
  });

  it('cobrar una cuota y una mora siguen para quienes cobran', () => {
    expect(rolesDe(CreditoPagosController, 'registrarPago')).toEqual(
      ROLES_CREDITO,
    );
    expect(rolesDe(CreditoPagosController, 'pagarMoraDeCuota')).toEqual(
      ROLES_CREDITO,
    );
  });

  it('escribir contratos y borrar archivos del expediente es de oficina; editar plantillas, de administración', () => {
    expect(rolesDe(ContratoCreditoController, 'crearContrato')).toEqual(
      ROLES_OFICINA,
    );
    expect(rolesDe(ContratoCreditoController, 'eliminarContrato')).toEqual(
      ROLES_OFICINA,
    );
    expect(rolesDe(ExpedienteCreditoController, 'quitarExpediente')).toEqual(
      ROLES_OFICINA,
    );
    expect(rolesDe(ExpedienteCreditoController, 'quitarArchivo')).toEqual(
      ROLES_OFICINA,
    );
    for (const m of [
      'crearPlantilla',
      'actualizarPlantilla',
      'activar',
      'desactivar',
    ]) {
      expect(rolesDe(PlantillaLegalController, m)).toEqual(
        ROLES_ADMINISTRACION,
      );
    }
  });

  it('las rutas peligrosas o vacías quedan retiradas (410)', () => {
    for (const m of ['createPagoCuota', 'deletePagoCuota', 'pagoMoraCuota']) {
      expect(tieneGuard(CuotasPagoController, m)).toBe(true);
    }
    for (const m of [
      'create',
      'findById',
      'findMany',
      'deleteAll',
      'deleteById',
    ]) {
      expect(tieneGuard(ContratoRetiradoController, m)).toBe(true);
    }
    expect(tieneGuard(PlantillaLegalRetiradaController, 'getHTML')).toBe(true);
    expect(tieneGuard(CreditoCuotasController, 'create')).toBe(true);
    for (const m of [
      'uploadArchivos',
      'getAllArchivos',
      'getExpedientePorCredito',
      'deleteAllArchivos',
      'deleteExpediente',
    ]) {
      expect(tieneGuard(CreditoClienteExpedienteController, m)).toBe(true);
    }
  });

  it('quién registra el crédito sale de la sesión: el cuerpo ya no lo acepta', () => {
    expect(Object.keys(new CrearCreditoDto())).not.toContain('creadoPorId');
  });
});
