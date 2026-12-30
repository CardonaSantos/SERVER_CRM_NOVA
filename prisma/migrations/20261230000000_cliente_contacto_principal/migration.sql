-- AlterEnum
ALTER TYPE "RelacionContactoCliente" ADD VALUE 'TITULAR' BEFORE 'FAMILIAR';
ALTER TYPE "RelacionContactoCliente" ADD VALUE 'REFERENCIA' BEFORE 'FAMILIAR';

-- AlterTable
ALTER TABLE "ClienteContacto" ADD COLUMN "esPrincipal" BOOLEAN NOT NULL DEFAULT false;

-- Un solo principal por cliente (índice parcial: Prisma no lo expresa en el esquema).
CREATE UNIQUE INDEX "ClienteContacto_principal_key" ON "ClienteContacto"("clienteId") WHERE "esPrincipal";
