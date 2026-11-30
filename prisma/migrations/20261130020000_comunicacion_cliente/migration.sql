-- CreateEnum
CREATE TYPE "TipoComunicacionCliente" AS ENUM ('FACTURA_GENERADA', 'RECORDATORIO_1', 'RECORDATORIO_2', 'DIA_PAGO', 'AVISO_MORA', 'SUSPENSION', 'REACTIVACION');

-- CreateEnum
CREATE TYPE "EstadoComunicacionCliente" AS ENUM ('PENDIENTE', 'ENVIANDO', 'ENVIADA', 'FALLIDA', 'OMITIDA', 'NO_ENTREGABLE', 'SIN_CONFIRMAR');

-- CreateTable
CREATE TABLE "ComunicacionCliente" (
    "id" SERIAL NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "tipo" "TipoComunicacionCliente" NOT NULL,
    "plantilla" TEXT,
    "destinos" TEXT[],
    "variables" JSONB NOT NULL,
    "estado" "EstadoComunicacionCliente" NOT NULL DEFAULT 'PENDIENTE',
    "motivoEstado" TEXT,
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "programadaPara" TIMESTAMP(3) NOT NULL,
    "primerIntentoEn" TIMESTAMP(3),
    "enviadaEn" TIMESTAMP(3),
    "proveedorMensajeIds" TEXT[],
    "errorCodigo" TEXT,
    "claveIdempotencia" TEXT NOT NULL,
    "facturaInternetId" INTEGER,
    "casoMoraId" INTEGER,
    "renglonCorteId" INTEGER,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ComunicacionCliente_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ComunicacionCliente_claveIdempotencia_key" ON "ComunicacionCliente"("claveIdempotencia");

-- CreateIndex
CREATE INDEX "ComunicacionCliente_estado_programadaPara_idx" ON "ComunicacionCliente"("estado", "programadaPara");

-- CreateIndex
CREATE INDEX "ComunicacionCliente_clienteId_creadoEn_idx" ON "ComunicacionCliente"("clienteId", "creadoEn");

-- AddForeignKey
ALTER TABLE "ComunicacionCliente" ADD CONSTRAINT "ComunicacionCliente_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "ClienteInternet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

