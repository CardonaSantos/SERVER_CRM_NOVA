-- Desde cuándo la zona está en su modo de corte actual (C18: un mes en SOLO_LISTA).
ALTER TABLE "FacturacionZona" ADD COLUMN     "modoCorteDesde" TIMESTAMP(3);
