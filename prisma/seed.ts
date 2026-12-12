import { PrismaClient } from '@prisma/client';
import { sembrarInicial } from './seed/inicial';

/**
 * Seed inicial de una instalación nueva (`npx prisma db seed`): empresa, super administrador y
 * catálogo de ubicaciones. Idempotente. Los clientes de demostración van aparte: `npm run seed:demo`.
 */
const prisma = new PrismaClient();

sembrarInicial(prisma)
  .catch((error) => {
    console.error('Error en el seed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
