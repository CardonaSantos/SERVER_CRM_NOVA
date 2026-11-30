-- Cobranza: casos de mora, lotes de corte, renglones y bitácora (guía de cobranza §7.5).
-- Todo aditivo: tablas, enums, índices y llaves nuevas; ComunicacionCliente.casoMoraId y
-- renglonCorteId ya existían vacías y ahora apuntan a sus tablas.

-- CreateEnum
CREATE TYPE "EstadoCasoMora" AS ENUM ('ABIERTO', 'EN_COLA', 'SUSPENDIDO', 'RESUELTO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "EstadoAvisoMora" AS ENUM ('PENDIENTE', 'ENVIADO', 'NO_ENTREGABLE', 'OMITIDO_SIMULACION');

-- CreateEnum
CREATE TYPE "MotivoCierreCasoMora" AS ENUM ('PAGO', 'REACTIVADO', 'CLIENTE_NO_ELEGIBLE', 'EXCLUIDO_MANUAL', 'CANCELADO_MANUAL', 'CAMBIO_MODO_ZONA');

-- CreateEnum
CREATE TYPE "OrigenLoteCorte" AS ENUM ('CRON', 'MANUAL');

-- CreateEnum
CREATE TYPE "ModoLoteCorte" AS ENUM ('SIMULACION', 'REAL');

-- CreateEnum
CREATE TYPE "EstadoLoteCorte" AS ENUM ('PENDIENTE_APROBACION', 'APROBADO', 'EN_EJECUCION', 'COMPLETADO', 'COMPLETADO_CON_PENDIENTES', 'CANCELADO');

-- CreateEnum
CREATE TYPE "EstadoRenglonCorte" AS ENUM ('PENDIENTE', 'EN_PROCESO', 'SUSPENDIDO', 'FALLIDO', 'BLOQUEADO_ROUTER', 'EXCLUIDO', 'OMITIDO_PAGADO', 'OMITIDO_NO_APLICA', 'SIN_CUENTA_PPPOE', 'SIMULADO');

-- CreateEnum
CREATE TYPE "TipoEventoLoteCorte" AS ENUM ('CREADO', 'APROBADO', 'CANCELADO', 'EJECUCION_INICIADA', 'EJECUCION_TERMINADA', 'RENGLON_EXCLUIDO', 'RENGLON_REINTENTADO');

-- CreateTable
CREATE TABLE "CasoMora" (
    "id" SERIAL NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "facturacionZonaId" INTEGER NOT NULL,
    "estado" "EstadoCasoMora" NOT NULL DEFAULT 'ABIERTO',
    "facturasVencidas" INTEGER NOT NULL,
    "montoVencido" DECIMAL(12,2) NOT NULL,
    "facturaMasAntiguaId" INTEGER,
    "umbralAplicado" INTEGER NOT NULL,
    "diasGraciaAplicados" INTEGER NOT NULL,
    "estadoAviso" "EstadoAvisoMora" NOT NULL DEFAULT 'PENDIENTE',
    "avisoEnviadoEn" TIMESTAMP(3),
    "avisoPrimerIntentoEn" TIMESTAMP(3),
    "cortarDesde" DATE,
    "suspendidoEn" TIMESTAMP(3),
    "cerradoEn" TIMESTAMP(3),
    "motivoCierre" "MotivoCierreCasoMora",
    "cerradoPorId" INTEGER,
    "comentarioCierre" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CasoMora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoteCorte" (
    "id" SERIAL NOT NULL,
    "facturacionZonaId" INTEGER NOT NULL,
    "fechaOperativa" DATE NOT NULL,
    "origen" "OrigenLoteCorte" NOT NULL,
    "modo" "ModoLoteCorte" NOT NULL,
    "estado" "EstadoLoteCorte" NOT NULL,
    "creadoPorId" INTEGER,
    "aprobadoPorId" INTEGER,
    "aprobadoEn" TIMESTAMP(3),
    "ejecutadoPorId" INTEGER,
    "ejecucionIniciadaEn" TIMESTAMP(3),
    "ejecucionTerminadaEn" TIMESTAMP(3),
    "canceladoPorId" INTEGER,
    "canceladoEn" TIMESTAMP(3),
    "motivoCancelacion" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LoteCorte_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RenglonCorte" (
    "id" SERIAL NOT NULL,
    "loteCorteId" INTEGER NOT NULL,
    "casoMoraId" INTEGER NOT NULL,
    "clienteId" INTEGER NOT NULL,
    "accesoInternetId" INTEGER,
    "cuentaPppoeId" INTEGER,
    "mikrotikRouterId" INTEGER,
    "estado" "EstadoRenglonCorte" NOT NULL,
    "facturasVencidas" INTEGER NOT NULL,
    "montoVencido" DECIMAL(12,2) NOT NULL,
    "sinAviso" BOOLEAN NOT NULL DEFAULT false,
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "pppoeOperacionId" INTEGER,
    "errorCodigo" TEXT,
    "errorMensaje" TEXT,
    "excluidoPorId" INTEGER,
    "excluidoEn" TIMESTAMP(3),
    "motivoExclusion" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RenglonCorte_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoteCorteEvento" (
    "id" SERIAL NOT NULL,
    "loteCorteId" INTEGER NOT NULL,
    "tipo" "TipoEventoLoteCorte" NOT NULL,
    "renglonCorteId" INTEGER,
    "usuarioId" INTEGER,
    "detalle" JSONB,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoteCorteEvento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CasoMora_facturacionZonaId_estado_idx" ON "CasoMora"("facturacionZonaId", "estado");

-- CreateIndex
CREATE INDEX "CasoMora_clienteId_creadoEn_idx" ON "CasoMora"("clienteId", "creadoEn");

-- CreateIndex
CREATE INDEX "CasoMora_estado_creadoEn_idx" ON "CasoMora"("estado", "creadoEn");

-- CreateIndex
CREATE INDEX "LoteCorte_facturacionZonaId_fechaOperativa_idx" ON "LoteCorte"("facturacionZonaId", "fechaOperativa");

-- CreateIndex
CREATE INDEX "LoteCorte_estado_fechaOperativa_idx" ON "LoteCorte"("estado", "fechaOperativa");

-- CreateIndex
CREATE INDEX "RenglonCorte_loteCorteId_estado_idx" ON "RenglonCorte"("loteCorteId", "estado");

-- CreateIndex
CREATE INDEX "RenglonCorte_casoMoraId_idx" ON "RenglonCorte"("casoMoraId");

-- CreateIndex
CREATE INDEX "RenglonCorte_clienteId_idx" ON "RenglonCorte"("clienteId");

-- CreateIndex
CREATE INDEX "LoteCorteEvento_loteCorteId_creadoEn_idx" ON "LoteCorteEvento"("loteCorteId", "creadoEn");

-- AddForeignKey
ALTER TABLE "ComunicacionCliente" ADD CONSTRAINT "ComunicacionCliente_casoMoraId_fkey" FOREIGN KEY ("casoMoraId") REFERENCES "CasoMora"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComunicacionCliente" ADD CONSTRAINT "ComunicacionCliente_renglonCorteId_fkey" FOREIGN KEY ("renglonCorteId") REFERENCES "RenglonCorte"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CasoMora" ADD CONSTRAINT "CasoMora_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "ClienteInternet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CasoMora" ADD CONSTRAINT "CasoMora_facturacionZonaId_fkey" FOREIGN KEY ("facturacionZonaId") REFERENCES "FacturacionZona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoteCorte" ADD CONSTRAINT "LoteCorte_facturacionZonaId_fkey" FOREIGN KEY ("facturacionZonaId") REFERENCES "FacturacionZona"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RenglonCorte" ADD CONSTRAINT "RenglonCorte_loteCorteId_fkey" FOREIGN KEY ("loteCorteId") REFERENCES "LoteCorte"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RenglonCorte" ADD CONSTRAINT "RenglonCorte_casoMoraId_fkey" FOREIGN KEY ("casoMoraId") REFERENCES "CasoMora"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RenglonCorte" ADD CONSTRAINT "RenglonCorte_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "ClienteInternet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoteCorteEvento" ADD CONSTRAINT "LoteCorteEvento_loteCorteId_fkey" FOREIGN KEY ("loteCorteId") REFERENCES "LoteCorte"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Un solo caso abierto por cliente.
CREATE UNIQUE INDEX "CasoMora_clienteId_abierto_key"
ON "CasoMora" ("clienteId")
WHERE "estado" IN (
  'ABIERTO'::"EstadoCasoMora",
  'EN_COLA'::"EstadoCasoMora",
  'SUSPENDIDO'::"EstadoCasoMora"
);

-- Un lote de la jornada por zona y día.
CREATE UNIQUE INDEX "LoteCorte_zona_fecha_cron_key"
ON "LoteCorte" ("facturacionZonaId", "fechaOperativa")
WHERE "origen" = 'CRON'::"OrigenLoteCorte";

-- Un solo renglón activo por caso.
CREATE UNIQUE INDEX "RenglonCorte_casoMoraId_activo_key"
ON "RenglonCorte" ("casoMoraId")
WHERE "estado" IN (
  'PENDIENTE'::"EstadoRenglonCorte",
  'EN_PROCESO'::"EstadoRenglonCorte",
  'FALLIDO'::"EstadoRenglonCorte",
  'BLOQUEADO_ROUTER'::"EstadoRenglonCorte"
);
