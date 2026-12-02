-- CreateEnum
CREATE TYPE "RelacionContactoCliente" AS ENUM ('FAMILIAR', 'CONYUGE', 'TRABAJO', 'VECINO', 'PAGADOR', 'OTRO');

-- CreateTable
CREATE TABLE "ClienteContacto" (
    "id" SERIAL NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "telefono" TEXT NOT NULL,
    "relacion" "RelacionContactoCliente" NOT NULL DEFAULT 'OTRO',
    "whatsapp" BOOLEAN NOT NULL DEFAULT true,
    "nota" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClienteContacto_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClienteContacto_clienteId_idx" ON "ClienteContacto"("clienteId");

-- AddForeignKey
ALTER TABLE "ClienteContacto" ADD CONSTRAINT "ClienteContacto_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "ClienteInternet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
