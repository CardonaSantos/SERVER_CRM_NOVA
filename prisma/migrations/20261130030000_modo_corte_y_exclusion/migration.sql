-- CreateEnum
CREATE TYPE "ModoCorteZona" AS ENUM ('DESACTIVADO', 'SOLO_LISTA', 'CON_APROBACION', 'AUTOMATICO');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TipoCambioEstadoCliente" ADD VALUE 'EXCLUSION_CORTE';
ALTER TYPE "TipoCambioEstadoCliente" ADD VALUE 'FIN_EXCLUSION_CORTE';

-- AlterTable
ALTER TABLE "ClienteInternet" ADD COLUMN     "excluidoCorteEn" TIMESTAMP(3),
ADD COLUMN     "excluidoCortePorId" INTEGER,
ADD COLUMN     "excluirCorteAutomatico" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "motivoExclusionCorte" TEXT;

-- AlterTable
ALTER TABLE "FacturacionZona" ADD COLUMN     "corteConfiguradoEn" TIMESTAMP(3),
ADD COLUMN     "corteConfiguradoPorId" INTEGER,
ADD COLUMN     "diasGraciaCorte" INTEGER,
ADD COLUMN     "maxReintentosCorte" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "modoCorte" "ModoCorteZona" NOT NULL DEFAULT 'DESACTIVADO';

