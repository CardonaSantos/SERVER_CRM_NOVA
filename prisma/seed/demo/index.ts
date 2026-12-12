import { PrismaClient } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { MikrotikRouterSecretAesGcmAdapter } from '../../../src/modules/mikrotik-router-credentials/infra/crypto/mikrotik-router-secret-aes-gcm.adapter';
import { PppoeSecretAesGcmAdapter } from '../../../src/modules/pppoe-credentials/infra/crypto/pppoe-secret-aes-gcm.adapter';
import { sembrarInicial } from '../inicial';
import { Azar, Contexto, Tiempo } from './base';
import { sembrarCatalogos, sembrarUsuarios } from './catalogos';
import { sembrarClientes } from './clientes';
import { sembrarCobro } from './cobro';
import {
  sembrarCreditos,
  sembrarFotosCartera,
  sembrarNotificaciones,
  sembrarTecnicos,
} from './extras';
import { sembrarOperacion } from './operacion';
import { sembrarTickets } from './tickets';

export const CONTRASENA_DEMO_POR_DEFECTO = 'Demo.2026';

/**
 * Demo de «un mes de trabajo»: usuarios por rol, routers, clientes con cuentas
 * PPPoE, facturas y pagos, tickets, instalaciones, cobranza con listas de corte,
 * rutas de cobro, técnicos en campo, notificaciones y créditos.
 *
 * Las fechas salen del momento en que se corre: siempre se ve el último mes.
 * Seguridad:
 *  - Solo corre sobre una base sin clientes (antes: `npm run seed:reset`).
 *  - Las zonas quedan en SOLO_LISTA y sin recordatorios: no se envía nada a nadie
 *    ni se corta a nadie. Los routers no existen: una acción PPPoE desde la UI falla.
 *  - Las contraseñas PPPoE y de routers se cifran con las llaves del .env de esta
 *    instancia: corre el seed con el mismo .env que el servidor.
 */
export async function sembrarDemo(
  prisma: PrismaClient,
  env: NodeJS.ProcessEnv = process.env,
  ahora: Date = new Date(),
): Promise<void> {
  const clientes = await prisma.clienteInternet.count();
  if (clientes > 0) {
    throw new Error(
      `La base ya tiene ${clientes} clientes. El demo solo se carga en una base vacía: corre antes «npm run seed:reset».`,
    );
  }

  const { empresaId, adminId } = await sembrarInicial(prisma, env);
  console.log('Seed demo:');

  const config = {
    get: (clave: string) => env[clave],
  } as unknown as ConfigService;
  const cifradorPppoe = new PppoeSecretAesGcmAdapter(config);
  const cifradorRouter = new MikrotikRouterSecretAesGcmAdapter(config);

  const t = new Tiempo(ahora);
  const contrasena =
    env['SEED_DEMO_CONTRASENA']?.trim() || CONTRASENA_DEMO_POR_DEFECTO;
  const u = await sembrarUsuarios(prisma, empresaId, t, contrasena);
  const superAdmin = await prisma.usuario.findUniqueOrThrow({
    where: { id: adminId },
  });

  const ctx: Contexto = {
    prisma,
    empresaId,
    t,
    azar: new Azar(),
    superAdmin: {
      id: superAdmin.id,
      nombre: superAdmin.nombre,
      rol: 'SUPER_ADMIN',
    },
    admin: u.admin,
    coordinador: u.coordinador,
    oficina: [u.oficina1, u.oficina2],
    tecnicos: [u.tecnico1, u.tecnico2, u.tecnico3],
    cobrador: u.cobrador,
    tienda: u.tienda,
  };
  console.log(
    `  Usuarios: ${Object.keys(u).length} (contraseña de todos: ${contrasena}).`,
  );

  const cat = await sembrarCatalogos(ctx, (plano) =>
    cifradorRouter.encrypt(plano),
  );
  const lista = await sembrarClientes(ctx, cat, (plano) =>
    cifradorPppoe.encrypt(plano),
  );
  await sembrarOperacion(ctx, lista);
  const tickets = await sembrarTickets(ctx, cat, lista);
  await sembrarCobro(ctx, cat, lista);
  await sembrarFotosCartera(ctx, lista);
  await sembrarNotificaciones(ctx, tickets);
  await sembrarTecnicos(ctx, lista);
  await sembrarCreditos(ctx, lista);
  console.log('Demo listo.');
}
