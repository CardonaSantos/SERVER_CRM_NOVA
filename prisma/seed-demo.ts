import { PrismaClient } from '@prisma/client';
import { sembrarDemo } from './seed/demo';

/**
 * Demo de un mes de trabajo (`npm run seed:demo`), sobre una base sin clientes.
 * Usa las llaves de cifrado del .env: el mismo que el servidor de esta instancia.
 */
try {
  process.loadEnvFile('.env');
} catch {
  // Sin .env: se usan las variables del entorno.
}
const prisma = new PrismaClient();

sembrarDemo(prisma)
  .catch((error) => {
    console.error('Error en el seed de demostración:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
