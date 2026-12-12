import { PrismaClient } from '@prisma/client';
import { sembrarInicial } from './inicial';

/** Con más clientes que esto, además hay que confirmar cuántos se van a borrar. */
const CLIENTES_SIN_CONFIRMAR = 200;

/**
 * Deja la base como recién instalada: vacía todas las tablas (menos el registro de
 * migraciones) y corre el seed inicial (empresa, super administrador y ubicaciones).
 *
 * Candados, porque en la base equivocada borra producción:
 *   SEED_CONFIRMAR_RESET=<nombre de la base>   siempre
 *   SEED_CONFIRMAR_CLIENTES=<cantidad>          si la base tiene más de 200 clientes
 */
export async function resetear(
  prisma: PrismaClient,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  const url = env['DATABASE_URL_CRM'];
  if (!url) throw new Error('Falta DATABASE_URL_CRM.');
  const base = new URL(url).pathname.replace(/^\//, '');

  if (env['SEED_CONFIRMAR_RESET'] !== base) {
    throw new Error(
      `Esto BORRA TODOS LOS DATOS de la base «${base}». Para confirmar, corre con SEED_CONFIRMAR_RESET=${base}`,
    );
  }
  const clientes = await prisma.clienteInternet.count();
  if (
    clientes > CLIENTES_SIN_CONFIRMAR &&
    env['SEED_CONFIRMAR_CLIENTES'] !== String(clientes)
  ) {
    throw new Error(
      `La base «${base}» tiene ${clientes} clientes: parece una base en uso. Si de verdad quieres borrarla, agrega SEED_CONFIRMAR_CLIENTES=${clientes}`,
    );
  }

  const tablas = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = current_schema() AND tablename <> '_prisma_migrations'`;
  console.log(
    `Reset de «${base}»: vaciando ${tablas.length} tablas (${clientes} clientes)...`,
  );
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${tablas.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`,
  );

  await sembrarInicial(prisma, env);
  console.log(
    'Base lista: solo el super administrador, la empresa y las ubicaciones.',
  );
}
