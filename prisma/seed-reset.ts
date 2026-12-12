import { PrismaClient } from '@prisma/client';
import { resetear } from './seed/reset';

/**
 * Deja la base vacía con solo el super administrador, la empresa y las ubicaciones
 * (`npm run seed:reset`). Pide confirmación por variable de entorno: ver `seed/reset.ts`.
 */
try {
  process.loadEnvFile('.env');
} catch {
  // Sin .env: se usan las variables del entorno.
}
const prisma = new PrismaClient();

resetear(prisma)
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
