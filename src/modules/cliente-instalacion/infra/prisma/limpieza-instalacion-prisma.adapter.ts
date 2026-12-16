import { Injectable } from '@nestjs/common';
import { PrismaTransaccional } from 'src/common/transaccion/prisma-transaccional.service';
import {
  LimpiezaInstalacionPort,
  ResultadoLiberacionPppoe,
} from '../../domain/ports/limpieza-instalacion.port';

/** Estados de una cuenta cuyo secret todavía no existe en ningún router. */
const SIN_PROVISIONAR = [
  'PENDIENTE_CREACION',
  'EN_INSTALACION',
  'PENDIENTE_ACTIVACION',
];
const INSTALACION_ABIERTA = [
  'PROGRAMADA',
  'REPROGRAMADA',
  'EN_PROCESO',
] as const;

@Injectable()
export class LimpiezaInstalacionPrismaAdapter
  implements LimpiezaInstalacionPort
{
  constructor(private readonly transaccional: PrismaTransaccional) {}

  private get db() {
    return this.transaccional.cliente;
  }

  async liberarPppoeSinProvisionar({
    instalacionId,
    operadorId,
    fecha,
  }: {
    instalacionId: number;
    operadorId: number;
    fecha: Date;
  }): Promise<ResultadoLiberacionPppoe> {
    const vinculo = await this.db.clienteInstalacionAcceso.findUnique({
      where: { instalacionId },
      include: { accesoInternet: { include: { cuentaPppoe: true } } },
    });

    // Un acceso que ya existía antes de la instalación no es suyo.
    if (!vinculo || vinculo.accion !== 'CREADO') return 'NO_APLICA';

    const acceso = vinculo.accesoInternet;
    const cuenta = acceso.cuentaPppoe;

    if (acceso.metodoAutenticacion !== 'PPPOE') return 'NO_APLICA';
    if (acceso.estado === 'BAJA') return 'NO_APLICA';
    if (acceso.estado !== 'PENDIENTE') return 'EN_ROUTER';

    // Otra instalación abierta sigue usando este acceso.
    const enUso = await this.db.clienteInstalacionAcceso.count({
      where: {
        accesoInternetId: acceso.id,
        instalacionId: { not: instalacionId },
        instalacion: { estado: { in: [...INSTALACION_ABIERTA] } },
      },
    });
    if (enUso > 0) return 'NO_APLICA';

    if (cuenta && cuenta.estado !== 'ELIMINADA') {
      const enCurso = await this.db.pppoeOperacion.count({
        where: {
          cuentaPppoeId: cuenta.id,
          estado: { in: ['EJECUTANDO', 'PARCIAL', 'EXITOSA'] },
        },
      });

      if (
        cuenta.secretCreadoEn ||
        !SIN_PROVISIONAR.includes(cuenta.estado) ||
        enCurso > 0
      ) {
        return 'EN_ROUTER';
      }

      await this.db.pppoeOperacion.updateMany({
        where: {
          cuentaPppoeId: cuenta.id,
          estado: { in: ['PENDIENTE', 'AUTORIZADA'] },
        },
        data: { estado: 'CANCELADA', canceladoEn: fecha },
      });
      await this.db.clientePppoeCuenta.update({
        where: { id: cuenta.id },
        data: { estado: 'ELIMINADA', eliminadoEn: fecha },
      });
      await this.db.pppoeAuditoria.create({
        data: {
          empresaId: cuenta.empresaId,
          clienteId: acceso.clienteId,
          accesoInternetId: acceso.id,
          cuentaPppoeId: cuenta.id,
          instalacionId,
          operadorId,
          origen: 'OPERADOR',
          accion: 'OPERACION_CANCELADA',
          descripcion:
            'Prealta dada de baja en el sistema: la instalación se descartó antes de crear el secret en el router.',
          estadoCuentaAnterior: cuenta.estado,
          estadoCuentaNuevo: 'ELIMINADA',
          usuarioPppoeSnapshot: cuenta.usuario,
        },
      });
    }

    await this.db.clienteAccesoInternet.update({
      where: { id: acceso.id },
      data: { estado: 'BAJA', dadoDeBajaEn: fecha },
    });

    return 'LIBERADA';
  }

  async devolverClienteSinInstalacion({
    instalacionId,
    clienteId,
    operadorId,
    motivo,
  }: {
    instalacionId: number;
    clienteId: number;
    operadorId: number;
    motivo: string;
  }): Promise<boolean> {
    const otras = await this.db.clienteInstalacion.count({
      where: {
        clienteId,
        id: { not: instalacionId },
        estado: { in: [...INSTALACION_ABIERTA] },
      },
    });
    if (otras > 0) return false;

    const cliente = await this.db.clienteInternet.findUnique({
      where: { id: clienteId },
      select: { empresaId: true, estadoCliente: true },
    });
    if (cliente?.estadoCliente !== 'EN_INSTALACION') return false;

    await this.db.clienteInternet.update({
      where: { id: clienteId },
      data: { estadoCliente: 'PENDIENTE_ACTIVO' },
    });
    await this.db.clienteEstadoHistorial.create({
      data: {
        empresaId: cliente.empresaId!,
        clienteId,
        tipoCambio: 'CAMBIO_ESTADO',
        estadoAnterior: 'EN_INSTALACION',
        estadoNuevo: 'PENDIENTE_ACTIVO',
        motivo,
        descripcion: `Instalación ${instalacionId} descartada.`,
        cambiadoPorId: operadorId,
      },
    });

    return true;
  }

  async bloqueosEliminacion(instalacionId: number): Promise<string[]> {
    const [gastos, equipos, accesoEquipos, enCurso] = await Promise.all([
      this.db.gastoOperativo.count({
        where: { clienteInstalacionId: instalacionId },
      }),
      this.db.clienteInstalacionEquipo.count({ where: { instalacionId } }),
      this.db.clienteAccesoEquipo.count({
        where: {
          OR: [
            { instalacionAsignacionId: instalacionId },
            { instalacionRetiroId: instalacionId },
          ],
        },
      }),
      this.db.pppoeOperacion.count({
        where: { instalacionId, estado: 'EJECUTANDO' },
      }),
    ]);

    return [
      gastos > 0 && 'gastos registrados',
      equipos + accesoEquipos > 0 && 'equipos asignados',
      enCurso > 0 && 'una operación PPPoE en curso',
    ].filter((b): b is string => !!b);
  }

  async eliminar(instalacionId: number): Promise<void> {
    await this.db.pppoeAuditoria.updateMany({
      where: { instalacionId },
      data: { instalacionId: null },
    });
    await this.db.pppoeOperacion.updateMany({
      where: { instalacionId },
      data: { instalacionId: null },
    });
    await this.db.clienteInstalacion.delete({ where: { id: instalacionId } });
  }
}
