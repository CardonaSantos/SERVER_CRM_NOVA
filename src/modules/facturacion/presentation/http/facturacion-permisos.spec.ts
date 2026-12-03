import { RolUsuario } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import { ROLES_PERMITIDOS } from 'src/auth/decoradores/roles.decorator';
import { FacturaEliminacionController } from './factura-eliminacion.controller';
import { FacturacionController } from './facturacion.controller';

describe('Permisos de facturación', () => {
  const reflector = new Reflector();
  const roles = (objetivo: object) =>
    reflector.get<RolUsuario[] | undefined>(
      ROLES_PERMITIDOS,
      objetivo as never,
    );
  const rutas = FacturacionController.prototype;

  it.each([
    ['eliminar pago', rutas.borrarPago],
    ['editar o anular', rutas.editar],
    ['eliminar factura', rutas.borrarFactura],
    ['cargar la edición', rutas.paraEditar],
    ['bitácora', FacturaEliminacionController],
  ])('el cobrador no puede: %s', (_, objetivo) => {
    expect(roles(objetivo)).not.toContain(RolUsuario.COBRADOR);
    expect(roles(objetivo)).toHaveLength(Object.values(RolUsuario).length - 1);
  });

  it('el reporte en Excel no es para el técnico', () => {
    expect(roles(rutas.excel)).not.toContain(RolUsuario.TECNICO);
    expect(roles(rutas.excel)).toContain(RolUsuario.COBRADOR);
  });

  it.each([
    ['listar', rutas.listar],
    ['detalle', rutas.detalle],
    ['impresión', rutas.impresion],
    ['cobrar', rutas.registrarPago],
    ['cobrar en ruta', rutas.registrarPagoRuta],
    ['generar', rutas.generar],
  ])('sigue abierto: %s', (_, objetivo) => {
    expect(roles(objetivo)).toBeUndefined();
  });
});
