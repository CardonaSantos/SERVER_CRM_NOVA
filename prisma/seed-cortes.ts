import { PrismaClient } from '@prisma/client';
import { sembrarCortes } from './seed/cortes';

/** Clientes para probar el corte por mora (`npm run seed:cortes`). Solo en una base local. */
try {
  process.loadEnvFile('.env');
} catch {
  // Sin .env: se usan las variables del entorno.
}

const host = new URL(process.env['DATABASE_URL_CRM'] ?? 'postgresql://sin-url')
  .hostname;
if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) {
  console.error(
    'seed:cortes solo corre sobre una base local; DATABASE_URL_CRM apunta a otro servidor.',
  );
  process.exit(1);
}

const prisma = new PrismaClient();

sembrarCortes(prisma)
  .catch((error) => {
    console.error('Error en el seed de cortes:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
